using CommerceHub.Api.Contracts.Products;
using CommerceHub.Api.Data;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

namespace CommerceHub.Api.Controllers;

[Route("api/vendor/dashboard")]
public class VendorDashboardController(ApplicationDbContext context) : VendorControllerBase(context)
{
    [HttpGet]
    public async Task<IActionResult> Overview(CancellationToken ct)
    {
        var profile = await Db.Users.Where(u => u.Id == Owner).Select(u => new {
            u.FullName,
            Store = Db.VendorProfiles.Where(v => v.UserId == u.Id)
                .Select(v => new { v.StoreName, v.SellingEnabled }).FirstOrDefault(),
            Logo = Db.ManagedImages.Where(i => i.UserId == u.Id && i.Slot == "logo")
                .Select(i => (Guid?)i.Id).FirstOrDefault()
        }).SingleAsync(ct);
        var catalog = Owned.AsNoTracking().Where(p => !p.IsArchived);
        var totals = await catalog.GroupBy(p => p.VendorId).Select(g => new {
            Total = g.Count(), Active = g.Count(p => p.IsActive),
            Low = g.Count(p => p.StockQuantity > 0 && p.StockQuantity <= SellerQueries.LowStock),
            Empty = g.Count(p => p.StockQuantity == 0)
        }).SingleOrDefaultAsync(ct);

        var now = DateTime.UtcNow;
        var first = now.AddHours(8).Date.AddDays(-6);
        var start = first.AddHours(-8);
        var groups = await Owned.Where(p => p.CreatedAtUtc >= start && p.CreatedAtUtc <= now)
            .GroupBy(p => p.CreatedAtUtc.AddHours(8).Date)
            .Select(g => new { Date = g.Key, Count = g.Count() })
            .ToDictionaryAsync(x => x.Date, x => x.Count, ct);
        var days = Enumerable.Range(0, 7).Select(i => first.AddDays(i))
            .Select(d => new DayCount(DateOnly.FromDateTime(d), groups.GetValueOrDefault(d))).ToArray();
        var recent = await catalog.OrderByDescending(p => p.CreatedAtUtc).ThenByDescending(p => p.Id)
            .Take(4).Listings(Db).ToListAsync(ct);
        return Ok(new SellerSummary(profile.FullName, profile.Store?.StoreName, profile.Logo,
            profile.Store?.SellingEnabled ?? true, totals?.Total ?? 0, totals?.Active ?? 0,
            totals == null ? 0 : totals.Total - totals.Active, totals?.Low ?? 0, totals?.Empty ?? 0, days, recent));
    }
}
