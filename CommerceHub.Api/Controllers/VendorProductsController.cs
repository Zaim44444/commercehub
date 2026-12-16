using System.ComponentModel.DataAnnotations;
using CommerceHub.Api.Contracts.Products;
using CommerceHub.Api.Data;
using CommerceHub.Api.Models;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

namespace CommerceHub.Api.Controllers;

[Route("api/vendor/products")]
public class VendorProductsController(ApplicationDbContext context) : VendorControllerBase(context)
{
    private static void Apply(Product product, CreateProductRequest request)
    {
        product.Name = request.Name.Trim();
        product.Description = string.IsNullOrWhiteSpace(request.Description) ? null : request.Description.Trim();
        product.Price = request.Price;
        product.StockQuantity = request.StockQuantity;
    }

    [HttpPost]
    public async Task<IActionResult> Create(CreateProductRequest request, CancellationToken ct)
    {
        if (await Restricted(ct)) return Blocked();
        var product = new Product { VendorId = Owner, Name = request.Name };
        Apply(product, request);
        Db.Products.Add(product);
        await Db.SaveChangesAsync(ct);
        var result = await Owned.Where(p => p.Id == product.Id).Listings(Db).SingleAsync(ct);
        return CreatedAtAction(nameof(GetById), new { id = product.Id }, result);
    }

    [HttpGet]
    public async Task<IActionResult> Index(
        [FromQuery, Range(1, 1_000_000)] int page = 1,
        [FromQuery, Range(1, 100)] int pageSize = 20,
        [FromQuery, StringLength(100)] string? search = null,
        [FromQuery, AllowedValues("all", "active", "inactive", "archived")] string status = "all",
        [FromQuery, AllowedValues("all", "low", "empty", "healthy")] string stock = "all",
        [FromQuery, AllowedValues("newest", "name", "price", "stock")] string sort = "newest",
        CancellationToken ct = default)
    {
        var query = Owned.AsNoTracking().Where(p => p.IsArchived == (status == "archived"));
        if (!string.IsNullOrWhiteSpace(search)) query = query.Where(p => p.Name.Contains(search.Trim()));
        if (status is "active" or "inactive") query = query.Where(p => p.IsActive == (status == "active"));
        query = stock switch
        {
            "low" => query.Where(p => p.StockQuantity > 0 && p.StockQuantity <= SellerQueries.LowStock),
            "empty" => query.Where(p => p.StockQuantity == 0),
            "healthy" => query.Where(p => p.StockQuantity > SellerQueries.LowStock),
            _ => query
        };
        var total = await query.CountAsync(ct);
        var ordered = sort switch
        {
            "name" => query.OrderBy(p => p.Name),
            "stock" => query.OrderBy(p => p.StockQuantity),
            "price" => query.OrderBy(p => p.Price),
            _ => query.OrderByDescending(p => p.CreatedAtUtc)
        };
        var items = await ordered.ThenByDescending(p => p.Id).Skip((page - 1) * pageSize)
            .Take(pageSize).Listings(Db).ToListAsync(ct);
        return Ok(new ListingPage(items, page, pageSize, total, (int)Math.Ceiling(total / (double)pageSize),
            !await Restricted(ct)));
    }

    [HttpGet("{id:int}")]
    public async Task<IActionResult> GetById([Range(1, int.MaxValue)] int id, CancellationToken ct)
    {
        var item = await Owned.AsNoTracking().Where(p => p.Id == id).Listings(Db).SingleOrDefaultAsync(ct);
        if (item == null) return NotFound();
        var ids = await Db.ManagedImages.Where(i => i.ProductId == id && i.UserId == Owner)
            .OrderBy(i => i.DisplayOrder).Select(i => i.Id).ToArrayAsync(ct);
        return Ok(item with { ImageIds = ids });
    }

    [HttpPatch("{id:int}")]
    public Task<IActionResult> Edit(int id, ListingChange request, CancellationToken ct) =>
        Change(id, request.PreviousUpdate, p => Apply(p, request.Product), false, ct);

    [HttpPatch("{id:int}/stock")]
    public Task<IActionResult> Stock(int id, StockChange request, CancellationToken ct) =>
        Change(id, request.PreviousUpdate, p => p.StockQuantity = request.Quantity!.Value, false, ct);

    [HttpPatch("{id:int}/status")]
    public Task<IActionResult> Status(int id, ListingState request, CancellationToken ct) =>
        Change(id, request.PreviousUpdate, p => p.IsActive = request.Value!.Value, false, ct);

    [HttpPatch("{id:int}/archive")]
    public Task<IActionResult> Archive(int id, ListingState request, CancellationToken ct) =>
        Change(id, request.PreviousUpdate, p =>
        {
            p.IsArchived = request.Value!.Value;
            p.IsActive = false;
        }, true, ct);

    private async Task<IActionResult> Change(int id, DateTime? previous, Action<Product> apply,
        bool allowArchived, CancellationToken ct)
    {
        if (id < 1) return BadRequest();
        var item = await Owned.SingleOrDefaultAsync(p => p.Id == id, ct);
        if (item == null) return NotFound();
        if (item.IsSuspended || await Restricted(ct)) return Blocked();
        if (item.IsArchived && !allowArchived) return Conflict(new { message = "Restore this product first." });
        if (item.UpdatedAtUtc != previous) return Conflict(new { message = "Product changed. Refresh before editing." });
        apply(item);
        item.UpdatedAtUtc = DateTime.UtcNow;
        await Db.SaveChangesAsync(ct);
        return Ok(new { item.Id, item.UpdatedAtUtc });
    }
}
