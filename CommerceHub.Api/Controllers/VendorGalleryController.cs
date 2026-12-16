using System.ComponentModel.DataAnnotations;
using CommerceHub.Api.Data;
using CommerceHub.Api.Models;
using CommerceHub.Api.Services;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

namespace CommerceHub.Api.Controllers;

[Route("api/vendor/products/{productId:int}/images")]
public class VendorGalleryController(ApplicationDbContext context) : VendorControllerBase(context)
{
    private IQueryable<ManagedImage> Gallery(int productId) =>
        Db.ManagedImages.AsNoTracking().Where(i => i.ProductId == productId && i.UserId == Owner)
            .OrderBy(i => i.DisplayOrder);

    [HttpGet]
    public async Task<IActionResult> Read(int productId, CancellationToken ct)
    {
        var product = await Owned.Where(p => p.Id == productId).Select(p => new { p.UpdatedAtUtc }).SingleOrDefaultAsync(ct);
        if (product == null) return NotFound();
        var ids = await Gallery(productId).Select(i => i.Id).ToArrayAsync(ct);
        return Ok(new { product.UpdatedAtUtc, imageIds = ids });
    }

    // A complete ordered set. Each position is either a retained ID or one new file.
    [HttpPut, Consumes("multipart/form-data")]
    [RequestSizeLimit(5 * ImageContent.Limit + 65536)]
    public async Task<IActionResult> Save(int productId, [FromForm, Required, Range(0, 5)] int? count,
        [FromForm] DateTime? previousUpdate, CancellationToken ct)
    {
        var product = await Owned.SingleOrDefaultAsync(p => p.Id == productId, ct);
        if (product == null) return NotFound();
        if (product.IsArchived || product.IsSuspended || await Restricted(ct)) return Blocked();
        var form = Request.Form;
        if (!form.ContainsKey("previousUpdate") || count == null || form.Files.Count > count ||
            form.Keys.Count + form.Files.Count != count + 2) return BadRequest();
        var old = await Gallery(productId).ToListAsync(ct);
        var next = new List<ManagedImage>();
        for (var index = 0; index < count; index++)
        {
            var key = $"image{index}";
            if (form.Files[key] is { } file)
            {
                var bytes = ImageContent.Normalize(file);
                if (bytes == null) return BadRequest(new { message = $"Image {index + 1} needs a valid JPEG or PNG up to 768 KB." });
                next.Add(new ManagedImage {
                    UserId = Owner, Slot = "product", ProductId = productId, Content = bytes,
                    SizeBytes = bytes.Length, ContentType = file.ContentType
                });
            }
            else
            {
                if (!Guid.TryParse(form[key], out var id) || next.Any(i => i.Id == id)) return BadRequest();
                var retained = old.SingleOrDefault(i => i.Id == id);
                if (retained == null) return NotFound();
                next.Add(retained);
            }
        }

        // An identical replay after a lost response succeeds without rotating image IDs.
        if (old.Count == next.Count && old.Zip(next).All(pair => pair.First.Id == pair.Second.Id ||
            (!old.Contains(pair.Second) && pair.First.Content != null && pair.Second.Content != null &&
             pair.First.Content.SequenceEqual(pair.Second.Content))))
            return Ok(new { product.UpdatedAtUtc, imageIds = old.Select(i => i.Id) });
        if (product.UpdatedAtUtc != previousUpdate)
            return Conflict(new { message = "Gallery changed. Reopen the product before editing." });

        // Reinsert the bounded set in the controller's transaction to avoid unique-key
        // collisions during swaps. Retained rows keep their GUID, bytes and legacy metadata.
        await Gallery(productId).ExecuteDeleteAsync(ct);
        for (int index = 0; index < next.Count; index++) next[index].DisplayOrder = index;
        Db.ManagedImages.AddRange(next);
        product.UpdatedAtUtc = DateTime.UtcNow;
        await Db.SaveChangesAsync(ct);
        return Ok(new { product.UpdatedAtUtc, imageIds = next.Select(i => i.Id) });
    }
}
