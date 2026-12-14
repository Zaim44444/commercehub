using System.ComponentModel.DataAnnotations;
using CommerceHub.Api.Contracts.Admin;
using CommerceHub.Api.Data;
using CommerceHub.Api.Models;
using Microsoft.AspNetCore.Identity;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

namespace CommerceHub.Api.Controllers;

[Route("api/admin/users")]
public class AdminUsersController(
    ApplicationDbContext db, UserManager<ApplicationUser> userManager
) : AdminControllerBase(db)
{
    private IQueryable<string> Members(string role)
    {
        var normalized = role.ToUpperInvariant();
        return from membership in Db.UserRoles
               join item in Db.Roles on membership.RoleId equals item.Id
               where item.NormalizedName == normalized
               select membership.UserId;
    }

    // Project only public account fields and all assigned roles in one query.
    private IQueryable<Account> Accounts(IQueryable<ApplicationUser> users) =>
        users.Select(u => new Account(u.Id, u.FullName, u.Email, u.IsActive,
            DateTime.SpecifyKind(u.CreatedAtUtc, DateTimeKind.Utc),
            (from membership in Db.UserRoles
             join role in Db.Roles on membership.RoleId equals role.Id
             where membership.UserId == u.Id && role.Name != null
             orderby role.Name
             select role.Name!).ToArray()));

    [HttpGet]
    public async Task<IActionResult> Index([FromQuery] UserQuery query, CancellationToken ct)
    {
        var users = Db.Users.AsNoTracking();
        if (!string.IsNullOrWhiteSpace(query.Search))
        {
            var term = query.Search.Trim();
            users = users.Where(u => u.FullName.Contains(term)
                || (u.Email != null && u.Email.Contains(term)));
        }

        if (query.IsActive is bool active)
            users = users.Where(u => u.IsActive == active);

        if (query.Role != null)
        {
            var members = Members(query.Role);
            users = users.Where(u => members.Contains(u.Id));
        }

        var total = await users.CountAsync(ct);
        var ordered = query.Sort switch
        {
            "name" => users.OrderBy(u => u.FullName),
            "nameDesc" => users.OrderByDescending(u => u.FullName),
            "oldest" => users.OrderBy(u => u.CreatedAtUtc),
            _ => users.OrderByDescending(u => u.CreatedAtUtc)
        };

        var page = ordered.ThenBy(u => u.Id)
            .Skip((query.Page - 1) * query.PageSize).Take(query.PageSize);

        return Ok(new PageResult<Account>(await Accounts(page).ToListAsync(ct),
            query.Page, query.PageSize, total));
    }

    [HttpGet("{id}")]
    public async Task<IActionResult> Details([StringLength(450)] string id,
        [FromQuery, Range(1, 1_000_000)] int page = 1, CancellationToken ct = default)
    {
        var user = await Accounts(Db.Users.AsNoTracking().Where(u => u.Id == id))
            .SingleOrDefaultAsync(ct);
        if (user == null) return NotFound();

        Inventory? inventory = null;
        if (user.Roles.Contains("Vendor"))
        {
            const int size = 10;
            var products = Db.Products.AsNoTracking().Where(p => p.VendorId == user.Id);
            var counts = await products.GroupBy(p => p.IsActive)
                .Select(g => new { Active = g.Key, Count = g.Count() })
                .ToDictionaryAsync(row => row.Active, row => row.Count, ct);
            var items = await products.OrderByDescending(p => p.CreatedAtUtc).ThenBy(p => p.Id)
                .Skip((page - 1) * size).Take(size)
                .Select(p => new InventoryItem(p.Id, p.Name, p.Price, p.StockQuantity, p.IsActive))
                .ToListAsync(ct);

            inventory = new Inventory(counts.GetValueOrDefault(true), counts.GetValueOrDefault(false),
                new PageResult<InventoryItem>(items, page, size, counts.Values.Sum()));
        }

        return Ok(new AccountDetails(user, inventory));
    }

    [HttpPatch("{id}/status")]
    public async Task<IActionResult> UpdateStatus([StringLength(450)] string id,
        [FromBody] StatusChange request)
    {
        var user = await userManager.FindByIdAsync(id);
        if (user == null) return NotFound();
        // Compare canonical database IDs, since SQL Server may ignore casing.
        if (user.Id == AdminId && request.IsActive == false)
            return BadRequest(new { message = "You cannot deactivate your own account." });

        if (user.IsActive != request.IsActive)
        {
            user.IsActive = request.IsActive!.Value;
            var result = await userManager.UpdateAsync(user);
            if (!result.Succeeded) return Conflict();
        }

        return Ok(new { user.Id, user.IsActive });
    }

    [HttpPatch("{id}/roles/{role}")]
    public async Task<IActionResult> ChangeRole([StringLength(450)] string id,
        [AllowedValues("Admin", "Vendor", "Customer")] string role,
        [FromBody] RoleChange request, CancellationToken ct)
    {
        var user = await userManager.FindByIdAsync(id);
        if (user == null) return NotFound();
        if (user.Id == AdminId) return BadRequest(new { message = "You cannot edit your own roles." });

        var roles = await userManager.GetRolesAsync(user);
        if (roles.Contains(role) != request.Assigned)
        {
            if (request.Assigned == false && (roles.Count <= 1 ||
                (role == "Vendor" && await Db.Products.AnyAsync(p => p.VendorId == user.Id, ct))))
                return Conflict(new { message = "Keep at least one role and retain vendors with inventory." });

            if (!await Db.Roles.AnyAsync(r => r.Name == role, ct)) return NotFound();
            var result = request.Assigned == true
                ? await userManager.AddToRoleAsync(user, role)
                : await userManager.RemoveFromRoleAsync(user, role);
            if (!result.Succeeded) return Conflict();
        }

        return Ok(new { user.Id, role, request.Assigned });
    }

    [HttpPatch("{id}/products/{productId:int}/status")]
    public async Task<IActionResult> ProductStatus([StringLength(450)] string id,
        [Range(1, int.MaxValue)] int productId, [FromBody] StatusChange request,
        CancellationToken ct)
    {
        var vendors = Members("Vendor");
        var product = await Db.Products.SingleOrDefaultAsync(p => p.Id == productId
            && p.VendorId == id && vendors.Contains(p.VendorId), ct);
        if (product == null) return NotFound();

        if (product.IsActive != request.IsActive)
        {
            product.IsActive = request.IsActive!.Value;
            product.UpdatedAtUtc = DateTime.UtcNow;
            await Db.SaveChangesAsync(ct);
        }
        return Ok(new { product.Id, product.IsActive });
    }
}
