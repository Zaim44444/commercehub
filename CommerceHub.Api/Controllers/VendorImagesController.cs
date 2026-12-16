using System.ComponentModel.DataAnnotations;
using CommerceHub.Api.Data;
using CommerceHub.Api.Models;
using CommerceHub.Api.Services;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

namespace CommerceHub.Api.Controllers;

[Route("api/vendor/images")]
public class VendorImagesController(ApplicationDbContext context, ManagedImages images) : VendorControllerBase(context)
{
    [HttpGet("{id:guid}")]
    public async Task<IActionResult> Read(Guid id, CancellationToken ct)
    {
        var image = await Db.ManagedImages.AsNoTracking().Where(i => i.Id == id && i.UserId == Owner &&
            (i.ProductId == null || Db.Products.Any(p => p.Id == i.ProductId && p.VendorId == Owner)))
            .SingleOrDefaultAsync(ct);
        Response.Headers.CacheControl = "private, no-store";
        Response.Headers.XContentTypeOptions = "nosniff";
        return images.Read(image);
    }

    [HttpPost("{slot}")]
    [RequestSizeLimit(ImageContent.Limit + 32768)]
    public async Task<IActionResult> Change([AllowedValues("avatar", "logo", "banner", "product")] string slot,
        [FromForm] IFormFile? file, [FromForm] bool remove,
        [FromForm, Range(1, int.MaxValue)] int? productId, [FromForm] DateTime? previousUpdate, CancellationToken ct)
    {
        if ((slot == "product") != productId.HasValue || remove == (file != null)) return BadRequest();
        if (productId.HasValue)
        {
            var product = await Owned.SingleOrDefaultAsync(p => p.Id == productId, ct);
            if (product == null) return NotFound();
            if (product.IsArchived || product.IsSuspended) return Blocked();
            // A new listing has a null timestamp. Older clients omit the field entirely.
            if (Request.Form.ContainsKey("previousUpdate") && product.UpdatedAtUtc != previousUpdate)
                return Conflict(new { message = "Product changed. Reopen it to review the latest image." });
            product.UpdatedAtUtc = DateTime.UtcNow;
        }
        if (slot != "avatar" && await Restricted(ct)) return Blocked();
        var bytes = file == null ? null : ImageContent.Normalize(file);
        if (!remove && bytes == null) return BadRequest(new { message = "Select a valid JPEG or PNG up to 768 KB." });
        var previous = await images.ChangeAsync(Owner, slot, productId, bytes, ct);
        if (remove && !previous) return NotFound();
        return Ok(new { slot, removed = remove });
    }
}
