using CommerceHub.Api.Data;
using CommerceHub.Api.Models;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

namespace CommerceHub.Api.Services;

public sealed class ManagedImages(ApplicationDbContext db, IImageStorage storage, ILogger<ManagedImages> log)
    : IAsyncDisposable
{
    private readonly List<string> touched = [];

    private static string Key(ManagedImage image)
    {
        var folder = image.Slot switch {
            "product" => "products", "avatar" => "avatars", "logo" => "logos", "banner" => "banners",
            _ => throw new InvalidDataException("Invalid image slot.")
        };
        var extension = image.ContentType switch {
            "image/jpeg" => ".jpg", "image/png" => ".png",
            _ => throw new InvalidDataException("Invalid image type.")
        };
        return $"{folder}/{image.Id:N}{extension}";
    }

    public IActionResult Read(ManagedImage? image)
    {
        if (image == null) return new NotFoundResult();
        if (image.RelativePath == null)
            return image.Content is { Length: > 0 } legacy
                ? new FileContentResult(legacy, legacy[0] == 0x89 ? "image/png" : "image/jpeg")
                : new NotFoundResult();
        if (image.RelativePath != Key(image)) return new NotFoundResult();
        var stream = storage.Open(image.RelativePath);
        if (stream == null) return new NotFoundResult();
        return new FileStreamResult(stream, image.ContentType!);
    }

    private void Track(string key)
    {
        storage.Mark(key);
        touched.Add(key);
    }

    // Both controller bases wrap this operation in a serializable SQL transaction.
    public async Task<bool> ChangeAsync(string userId, string slot, int? productId, byte[]? bytes, CancellationToken ct)
    {
        var query = db.ManagedImages.Where(i => i.UserId == userId && i.Slot == slot && i.ProductId == productId);
        var old = await query.AsNoTracking().OrderBy(i => i.DisplayOrder).FirstOrDefaultAsync(ct);
        if (old?.RelativePath != null)
        {
            if (old.RelativePath != Key(old)) throw new InvalidDataException("Unexpected image key.");
            Track(old.RelativePath);
        }
        if (old != null) await query.Where(i => i.Id == old.Id).ExecuteDeleteAsync(ct);
        if (bytes != null)
        {
            var image = new ManagedImage {
                UserId = userId, ProductId = productId, Slot = slot, SizeBytes = bytes.Length,
                ContentType = bytes[0] == 0x89 ? "image/png" : "image/jpeg"
            };
            image.Content = bytes;
            image.DisplayOrder = old?.DisplayOrder ?? 0;
            db.ManagedImages.Add(image);
        }
        await db.SaveChangesAsync(ct);
        return old != null;
    }

    public async Task ReconcileAsync(string key, CancellationToken ct)
    {
        var id = Guid.ParseExact(Path.GetFileNameWithoutExtension(key), "N");
        var referenced = await db.ManagedImages.AsNoTracking().AnyAsync(i => i.Id == id, ct);
        storage.Resolve(key, referenced);
    }

    // Request scope ends after the controller transaction has committed or rolled back.
    // Recheck SQL even on ambiguous commit failures. Never guess if SQL is unavailable.
    public async ValueTask DisposeAsync()
    {
        foreach (var key in touched)
        {
            try { await ReconcileAsync(key, CancellationToken.None); }
            catch (Exception error) { log.LogWarning(error, "Deferred cleanup of image {Key}", key); }
        }
    }
}

public sealed class ImageCleanup(IImageStorage storage, IServiceScopeFactory scopes, ILogger<ImageCleanup> log)
    : BackgroundService
{
    protected override async Task ExecuteAsync(CancellationToken ct)
    {
        using var timer = new PeriodicTimer(TimeSpan.FromHours(1));
        do
        {
            try
            {
                await using var scope = scopes.CreateAsyncScope();
                var images = scope.ServiceProvider.GetRequiredService<ManagedImages>();
                foreach (var key in storage.Pending(DateTime.UtcNow.AddHours(-1)))
                {
                    try { await images.ReconcileAsync(key, ct); }
                    catch (Exception error) when (!ct.IsCancellationRequested)
                    { log.LogWarning(error, "Will retry cleanup of image {Key}", key); }
                }
            }
            catch (Exception error) when (!ct.IsCancellationRequested)
            { log.LogWarning(error, "Image cleanup deferred"); }
        } while (await timer.WaitForNextTickAsync(ct));
    }
}
