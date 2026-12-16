using System.ComponentModel.DataAnnotations;
using CommerceHub.Api.Data;
using CommerceHub.Api.Models;
using CommerceHub.Api.Services;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

namespace CommerceHub.Api.Controllers;

[Route("api/admin")]
public class AdminImagesController(ApplicationDbContext context, ManagedImages images) : AdminControllerBase(context)
{
    [HttpGet("images/{imageId:guid}")]
    public async Task<IActionResult> Download(Guid imageId, CancellationToken ct)
    {
        var image = await Db.ManagedImages.AsNoTracking().SingleOrDefaultAsync(i => i.Id == imageId, ct);
        Response.Headers.CacheControl = "private, no-store";
        Response.Headers.XContentTypeOptions = "nosniff";
        return images.Read(image);
    }

    [HttpPost("users/{id}/images/{slot}")]
    [RequestSizeLimit(ImageContent.Limit + 32768)]
    public async Task<IActionResult> Change([StringLength(450)] string id,
        [AllowedValues("avatar", "logo", "banner", "product")] string slot,
        [FromForm] IFormFile? file, [FromForm] bool remove, [FromForm, Range(1, int.MaxValue)] int? productId,
        CancellationToken ct)
    {
        if ((slot == "product") != productId.HasValue || remove == (file != null)) return BadRequest();
        if (!await Db.Users.AnyAsync(u => u.Id == id, ct)) return NotFound();
        if (slot != "avatar" && !await (
            from m in Db.UserRoles join r in Db.Roles on m.RoleId equals r.Id
            where m.UserId == id && r.NormalizedName == "VENDOR" select m
        ).AnyAsync(ct)) return NotFound();
        if (productId != null)
        {
            var product = await Db.Products.SingleOrDefaultAsync(p => p.Id == productId && p.VendorId == id, ct);
            if (product == null) return NotFound();
            product.UpdatedAtUtc = DateTime.UtcNow;
        }

        var bytes = file == null ? null : ImageContent.Normalize(file);
        if (!remove && bytes == null) return BadRequest(new { message = "Invalid or oversized image." });

        var previous = await images.ChangeAsync(id, slot, productId, bytes, ct);
        if (remove && !previous) return NotFound();
        Audit(id, slot + (remove ? " removed" : !previous ? " uploaded" : " replaced"),
            "Image", productId: productId);
        return Ok(new { slot, removed = remove });
    }
}
