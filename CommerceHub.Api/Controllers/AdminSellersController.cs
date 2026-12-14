using System.ComponentModel.DataAnnotations;
using CommerceHub.Api.Contracts.Admin;
using CommerceHub.Api.Data;
using CommerceHub.Api.Models;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

namespace CommerceHub.Api.Controllers;

[Route("api/admin/users/{id}")]
public class AdminSellersController(ApplicationDbContext context) : AdminControllerBase(context)
{
    private IQueryable<string> Sellers =>
        from m in Db.UserRoles join r in Db.Roles on m.RoleId equals r.Id
        where r.NormalizedName == "VENDOR" select m.UserId;

    private async Task<VendorProfile?> Profile(string id, CancellationToken ct)
    {
        var owner = await Sellers.SingleOrDefaultAsync(x => x == id, ct);
        if (owner == null) return null;
        var store = await Db.VendorProfiles.FindAsync([owner], ct);
        if (store != null) return store;
        return Db.VendorProfiles.Add(new VendorProfile { UserId = owner }).Entity;
    }

    [HttpPatch("store")]
    public async Task<IActionResult> Store([StringLength(450)] string id, StoreChange request, CancellationToken ct)
    {
        var store = await Profile(id, ct);
        if (store == null) return NotFound();
        Audit(store.UserId, "Store profile updated", "Store");
        store.StoreName = request.StoreName.Trim();
        store.Description = request.Description?.Trim();
        store.BusinessEmail = request.BusinessEmail?.Trim();
        store.BusinessPhone = request.BusinessPhone?.Trim();
        await Db.SaveChangesAsync(ct);
        return Ok(new { store.UserId });
    }

    [HttpPatch("selling")]
    public async Task<IActionResult> Selling([StringLength(450)] string id, StatusChange request, CancellationToken ct)
    {
        var store = await Profile(id, ct);
        if (store == null) return NotFound();
        Audit(store.UserId, "Selling privileges changed", "Store", store.SellingEnabled.ToString(),
            request.IsActive.ToString());
        store.SellingEnabled = request.IsActive!.Value;
        await Db.SaveChangesAsync(ct);
        return Ok(new { store.UserId, store.SellingEnabled });
    }

    [HttpPatch("products/{productId:int}")]
    public async Task<IActionResult> EditProduct([StringLength(450)] string id,
        [Range(1, int.MaxValue)] int productId, ProductChange request, CancellationToken ct)
    {
        var sellers = Sellers;
        var product = await Db.Products.SingleOrDefaultAsync(p => p.Id == productId &&
            p.VendorId == id && sellers.Contains(p.VendorId), ct);
        if (product == null) return NotFound();
        if (product.UpdatedAtUtc != request.PreviousUpdate) return Conflict();

        var data = request.Product;
        Audit(product.VendorId, "Listing edited", "Product",
            FormattableString.Invariant($"Price {product.Price:F2}, stock {product.StockQuantity}"),
            FormattableString.Invariant($"Price {data.Price:F2}, stock {data.StockQuantity}"),
            request.Reason, product.Id);
        product.Name = data.Name.Trim();
        product.Description = data.Description?.Trim();
        product.Price = data.Price;
        product.StockQuantity = data.StockQuantity;
        product.UpdatedAtUtc = DateTime.UtcNow;
        await Db.SaveChangesAsync(ct);
        return Ok(new { product.Id, product.UpdatedAtUtc });
    }
}
