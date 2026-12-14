using System.ComponentModel.DataAnnotations;
using CommerceHub.Api.Data;
using CommerceHub.Api.Models;
using CommerceHub.Api.Services;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

namespace CommerceHub.Api.Controllers;

[Route("api/admin")]
public class AdminImagesController(ApplicationDbContext context) : AdminControllerBase(context)
{
    [HttpGet("images/{imageId:guid}")]
    public async Task<IActionResult> Download(Guid imageId, CancellationToken ct)
    {
        var bytes = await Db.ManagedImages.Where(i => i.Id == imageId)
            .Select(i => i.Content).SingleOrDefaultAsync(ct);
        if (bytes == null) return NotFound();
        Response.Headers.CacheControl = "private, no-store";
        Response.Headers.XContentTypeOptions = "nosniff";
        return File(bytes, bytes[0] == 0x89 ? "image/png" : "image/jpeg");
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
        if (productId != null && !await Db.Products.AnyAsync(p => p.Id == productId && p.VendorId == id, ct))
            return NotFound();

        var bytes = file == null ? null : ImageContent.Normalize(file);
        if (!remove && bytes == null) return BadRequest(new { message = "Invalid or oversized image." });

        var previous = await Db.ManagedImages.Where(i => i.UserId == id && i.Slot == slot && i.ProductId == productId)
            .ExecuteDeleteAsync(ct);
        if (remove && previous == 0) return NotFound();
        Audit(id, slot + (remove ? " removed" : previous == 0 ? " uploaded" : " replaced"),
            "Image", productId: productId);
        if (bytes != null)
            Db.ManagedImages.Add(new ManagedImage { UserId = id, ProductId = productId, Slot = slot, Content = bytes });
        await Db.SaveChangesAsync(ct);
        return Ok(new { slot, removed = remove });
    }
}
