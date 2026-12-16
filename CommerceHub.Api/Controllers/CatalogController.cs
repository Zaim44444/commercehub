using System.ComponentModel.DataAnnotations;
using System.Globalization;
using CommerceHub.Api.Data;
using CommerceHub.Api.Models;
using CommerceHub.Api.Services;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

namespace CommerceHub.Api.Controllers;

[ApiController]
[Route("api/catalog")]
public class CatalogController(ApplicationDbContext db, ManagedImages images) : ControllerBase
{
    public record Store(string Id, string? StoreName, string? Description);
    public record Item(int Id, string Name, string PriceText, bool InStock, string SellerId,
        string? StoreName, Guid? ImageId, string? Description);
    public record PageResult(List<Item> Items, int Page, int PageSize, int TotalCount, int TotalPages);

    public sealed class Filters
    {
        [StringLength(150)] public string? Search { get; init; }
        [Required, AllowedValues("newest", "priceAsc", "priceDesc")]
        public string Sort { get; init; } = "newest";
        [Range(1, 1000000)] public int Page { get; init; } = 1;
        [Range(1, 50)] public int PageSize { get; init; } = 20;
        [RegularExpression(@"^[0-9]{1,16}(\.[0-9]{1,2})?$")] public string? MinPrice { get; init; }
        [RegularExpression(@"^[0-9]{1,16}(\.[0-9]{1,2})?$")] public string? MaxPrice { get; init; }
    }

    // A vendor may publish before setting up a profile, as in VendorControllerBase.
    private IQueryable<ApplicationUser> Sellers =>
        from u in db.Users.AsNoTracking()
        join m in db.UserRoles on u.Id equals m.UserId
        join r in db.Roles on m.RoleId equals r.Id
        where u.IsActive && r.NormalizedName == "VENDOR"
            && !db.VendorProfiles.Any(v => v.UserId == u.Id && !v.SellingEnabled)
        select u;

    private IQueryable<Product> Published => db.Products.AsNoTracking().Where(p =>
        p.IsActive && !p.IsArchived && !p.IsSuspended && Sellers.Any(u => u.Id == p.VendorId));

    private IQueryable<Item> Project(IQueryable<Product> products, bool details) =>
        products.Select(p => new Item(p.Id, p.Name, p.Price.ToString("F2", CultureInfo.InvariantCulture),
            p.StockQuantity > 0, p.VendorId,
            db.VendorProfiles.Where(v => v.UserId == p.VendorId).Select(v => v.StoreName).FirstOrDefault(),
            db.ManagedImages.Where(i => i.UserId == p.VendorId && i.ProductId == p.Id && i.Slot == "product")
                .OrderBy(i => i.DisplayOrder).Select(i => (Guid?)i.Id).FirstOrDefault(), details ? p.Description : null));

    [AllowAnonymous, HttpGet("products")]
    [HttpGet("sellers/{sellerId}/products")]
    public async Task<ActionResult<PageResult>> Products([FromRoute, StringLength(450)] string? sellerId,
        [FromQuery] Filters filters, CancellationToken ct)
    {
        foreach (var pair in Request.Query)
        {
            if (pair.Value.Count != 1 || string.IsNullOrWhiteSpace(pair.Value[0]) ||
                pair.Key.ToLowerInvariant() is not ("search" or "sort" or "minprice" or "maxprice" or "page" or "pagesize"))
                return BadRequest(new { message = "Unknown, empty or repeated catalog filter." });
        }
        var min = decimal.Parse(filters.MinPrice ?? "0", CultureInfo.InvariantCulture);
        var max = decimal.Parse(filters.MaxPrice ?? "9999999999999999.99", CultureInfo.InvariantCulture);
        if (min > max) return BadRequest(new { message = "Minimum price exceeds maximum." });

        var query = Published;
        if (sellerId != null)
        {
            if (!await Sellers.AnyAsync(u => u.Id == sellerId, ct)) return NotFound();
            query = query.Where(p => p.VendorId == sellerId);
        }
        if (filters.Search?.Trim() is { Length: > 0 } term)
            query = query.Where(p => p.Name.Contains(term) || (p.Description != null && p.Description.Contains(term)));
        if (filters.MinPrice != null) query = query.Where(p => p.Price >= min);
        if (filters.MaxPrice != null) query = query.Where(p => p.Price <= max);
        var count = await query.CountAsync(ct);
        var ordered = filters.Sort switch
        {
            "priceAsc" => query.OrderBy(p => p.Price),
            "priceDesc" => query.OrderByDescending(p => p.Price),
            _ => query.OrderByDescending(p => p.CreatedAtUtc)
        };
        var size = filters.PageSize;
        var page = ordered.ThenByDescending(p => p.Id).Skip((filters.Page - 1) * size).Take(size);
        return new PageResult(await Project(page, false).ToListAsync(ct), filters.Page, size, count,
            (int)Math.Ceiling(count / (double)size));
    }

    [AllowAnonymous, HttpGet("products/{id:int:min(1)}")]
    public async Task<ActionResult<Item>> Product(int id, CancellationToken ct)
    {
        var item = await Project(Published.Where(p => p.Id == id), true).SingleOrDefaultAsync(ct);
        return item == null ? NotFound() : item;
    }

    [AllowAnonymous, HttpGet("sellers/{id}")]
    public async Task<ActionResult<Store>> Seller([StringLength(450)] string id, CancellationToken ct)
    {
        var store = await (from u in Sellers
            join v in db.VendorProfiles on u.Id equals v.UserId into profiles
            from profile in profiles.DefaultIfEmpty()
            where u.Id == id
            select new Store(u.Id, profile.StoreName, profile.Description)).SingleOrDefaultAsync(ct);
        return store == null ? NotFound() : store;
    }

    [AllowAnonymous, HttpGet("images/{id:guid}")]
    public async Task<IActionResult> Image(Guid id, CancellationToken ct)
    {
        var image = await db.ManagedImages.AsNoTracking().Where(i => i.Id == id && i.Slot == "product"
            && Published.Any(p => p.Id == i.ProductId && p.VendorId == i.UserId))
            .SingleOrDefaultAsync(ct);
        Response.Headers.CacheControl = "no-store";
        Response.Headers.XContentTypeOptions = "nosniff";
        return images.Read(image);
    }
}
