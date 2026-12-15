using System.ComponentModel.DataAnnotations;
using CommerceHub.Api.Data;
using CommerceHub.Api.Models;
using CommerceHub.Api.Services;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

namespace CommerceHub.Api.Controllers;

[Route("api/vendor/images")]
public class VendorImagesController(ApplicationDbContext context) : VendorControllerBase(context)
{
    [HttpGet("{id:guid}")]
    public async Task<IActionResult> Read(Guid id, CancellationToken ct)
    {
        var bytes = await Db.ManagedImages.Where(i => i.Id == id && i.UserId == Owner &&
            (i.ProductId == null || Db.Products.Any(p => p.Id == i.ProductId && p.VendorId == Owner)))
            .Select(i => i.Content).SingleOrDefaultAsync(ct);
        if (bytes == null) return NotFound();
        Response.Headers.CacheControl = "private, no-store";
        Response.Headers.XContentTypeOptions = "nosniff";
        return File(bytes, bytes[0] == 0x89 ? "image/png" : "image/jpeg");
    }

    [HttpPost("{slot}")]
    [RequestSizeLimit(ImageContent.Limit + 32768)]
    public async Task<IActionResult> Change([AllowedValues("avatar", "logo", "banner", "product")] string slot,
        [FromForm] IFormFile? file, [FromForm] bool remove,
        [FromForm, Range(1, int.MaxValue)] int? productId, CancellationToken ct)
    {
        if ((slot == "product") != productId.HasValue || remove == (file != null)) return BadRequest();
        if (productId.HasValue)
        {
            var product = await Owned.SingleOrDefaultAsync(p => p.Id == productId, ct);
            if (product == null) return NotFound();
            if (product.IsArchived || product.IsSuspended) return Blocked();
            product.UpdatedAtUtc = DateTime.UtcNow;
        }
        if (slot != "avatar" && await Restricted(ct)) return Blocked();
        var bytes = file == null ? null : ImageContent.Normalize(file);
        if (!remove && bytes == null) return BadRequest(new { message = "Select a valid JPEG or PNG up to 768 KB." });
        var previous = await Db.ManagedImages.Where(i => i.UserId == Owner && i.Slot == slot && i.ProductId == productId)
            .ExecuteDeleteAsync(ct);
        if (remove && previous == 0) return NotFound();
        if (bytes != null) Db.ManagedImages.Add(new ManagedImage {
            UserId = Owner, ProductId = productId, Slot = slot, Content = bytes
        });
        await Db.SaveChangesAsync(ct);
        return Ok(new { slot, removed = remove });
    }
}
