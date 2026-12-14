using System.ComponentModel.DataAnnotations;
using CommerceHub.Api.Contracts.Admin;
using CommerceHub.Api.Data;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

namespace CommerceHub.Api.Controllers;

[Route("api/admin/dashboard")]
public class AdminDashboardController(ApplicationDbContext db) : AdminControllerBase(db)
{
    [HttpGet("stats")]
    public async Task<IActionResult> Stats(CancellationToken ct)
    {
        var counts = await Db.Users.GroupBy(u => u.IsActive)
            .Select(g => new { Active = g.Key, Count = g.Count() })
            .ToDictionaryAsync(row => row.Active, row => row.Count, ct);

        var roles = await (
            from membership in Db.UserRoles
            join role in Db.Roles on membership.RoleId equals role.Id
            group membership by role.NormalizedName into memberships
            select new { Role = memberships.Key, Count = memberships.Count() }
        ).Where(row => row.Role != null)
            .ToDictionaryAsync(row => row.Role!, row => row.Count, ct);

        return Ok(new DashboardStats(counts.Values.Sum(), roles.GetValueOrDefault("CUSTOMER"),
            roles.GetValueOrDefault("VENDOR"), await Db.Products.CountAsync(ct),
            counts.GetValueOrDefault(true), counts.GetValueOrDefault(false),
            roles.GetValueOrDefault("ADMIN")));
    }

    [HttpGet("trends")]
    public async Task<IActionResult> RegistrationTrends(
        [FromQuery, AllowedValues(7, 30, 90)] int days = 30,
        CancellationToken ct = default)
    {
        // Malaysian calendar days. Keep the range predicate on the raw UTC column.
        const int offset = 8;
        var now = DateTime.UtcNow;
        var first = now.AddHours(offset).Date.AddDays(1 - days);
        var startUtc = first.AddDays(-days).AddHours(-offset);

        async Task<Dictionary<DateTime, int>> Daily(IQueryable<DateTime> timestamps) =>
            await timestamps.Where(t => t >= startUtc && t <= now)
                .GroupBy(t => t.AddHours(offset).Date)
                .Select(g => new { Day = g.Key, Count = g.Count() })
                .ToDictionaryAsync(row => row.Day, row => row.Count, ct);

        var users = await Daily(Db.Users.Select(u => u.CreatedAtUtc));
        var products = await Daily(Db.Products.Select(p => p.CreatedAtUtc));
        var series = Enumerable.Range(0, days).Select(index =>
        {
            var day = first.AddDays(index);
            return new RegistrationDay(DateOnly.FromDateTime(day),
                users.GetValueOrDefault(day), products.GetValueOrDefault(day));
        }).ToArray();

        return Ok(new Trends(users.Where(x => x.Key < first).Sum(x => x.Value),
            products.Where(x => x.Key < first).Sum(x => x.Value), series));
    }
}
