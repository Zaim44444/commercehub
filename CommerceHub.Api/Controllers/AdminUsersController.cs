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
             select role.Name!).ToArray(), u.EmailConfirmed,
            Db.ManagedImages.Where(i => i.UserId == u.Id && i.Slot == "avatar")
                .Select(i => (Guid?)i.Id).FirstOrDefault(),
            Db.VendorProfiles.Where(v => v.UserId == u.Id).Select(v => v.StoreName).FirstOrDefault(),
            Db.VendorProfiles.Where(v => v.UserId == u.Id).Select(v => (bool?)v.SellingEnabled).FirstOrDefault()));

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
        [FromQuery, Range(1, 1_000_000)] int page = 1,
        [FromQuery, StringLength(100)] string? productSearch = null,
        [FromQuery] bool? available = null, CancellationToken ct = default)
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
            var total = counts.Values.Sum();
            if (!string.IsNullOrWhiteSpace(productSearch))
                products = products.Where(p => p.Name.Contains(productSearch.Trim()));
            if (available is bool status) products = products.Where(p => p.IsActive == status);
            if (available != null || !string.IsNullOrWhiteSpace(productSearch))
                total = await products.CountAsync(ct);
            var items = await products.OrderByDescending(p => p.CreatedAtUtc).ThenBy(p => p.Id)
                .Skip((page - 1) * size).Take(size)
                .Select(p => new InventoryItem(p.Id, p.Name, p.Price,
                    p.Price.ToString("F2", System.Globalization.CultureInfo.InvariantCulture),
                    p.StockQuantity, p.IsActive, p.IsSuspended, p.IsArchived, p.Description, p.CreatedAtUtc, p.UpdatedAtUtc,
                    Db.ManagedImages.Where(i => i.ProductId == p.Id && i.UserId == user.Id).OrderBy(i => i.DisplayOrder)
                        .Select(i => (Guid?)i.Id).FirstOrDefault()))
                .ToListAsync(ct);

            var store = await Db.VendorProfiles.AsNoTracking().SingleOrDefaultAsync(v => v.UserId == id, ct);
            var images = await Db.ManagedImages.Where(i => i.UserId == id && i.ProductId == null)
                .Select(i => new { i.Slot, i.Id }).ToDictionaryAsync(i => i.Slot, i => (Guid?)i.Id, ct);
            inventory = new Inventory(counts.GetValueOrDefault(true), counts.GetValueOrDefault(false),
                new PageResult<InventoryItem>(items, page, size, total),
                new StoreDetails(store?.Description, store?.BusinessEmail, store?.BusinessPhone,
                    images.GetValueOrDefault("logo"), images.GetValueOrDefault("banner")));
        }

        var contact = await Db.Users.Where(u => u.Id == id)
            .Select(u => new { u.PhoneNumber, u.UpdatedAtUtc }).SingleAsync(ct);
        var isAdmin = user.Roles.Contains("Admin");
        var history = await Db.AdminAudits.AsNoTracking()
            .Where(x => x.UserId == user.Id || (isAdmin && x.AdministratorId == user.Id))
            .OrderByDescending(x => x.Id).Take(20)
            .Select(x => new AuditItem(x.AdministratorId, x.UserId, x.EntityType, x.ProductId,
                x.Action, x.Reason, x.Before, x.After, DateTime.SpecifyKind(x.CreatedAtUtc, DateTimeKind.Utc)))
            .ToListAsync(ct);
        return Ok(new AccountDetails(user, inventory, contact.PhoneNumber,
            contact.UpdatedAtUtc is DateTime updated ? DateTime.SpecifyKind(updated, DateTimeKind.Utc) : null, history));
    }

    [HttpPatch("{id}/profile")]
    public async Task<IActionResult> Profile([StringLength(450)] string id, ProfileChange request)
    {
        var user = await userManager.FindByIdAsync(id);
        if (user == null) return NotFound();

        var email = request.Email.Trim();
        var phone = request.PhoneNumber?.Trim();
        var changed = new List<string>();
        if (user.FullName != request.FullName.Trim()) changed.Add("name");
        if (user.Email != email)
        {
            var other = await userManager.FindByEmailAsync(email);
            if (other != null && other.Id != user.Id)
                return Conflict(new { message = "Email already in use." });
            changed.Add("email");
            if (user.Id != AdminId) await InvalidateSessions(user);
            user.Email = user.UserName = email;
            user.EmailConfirmed = false;
        }
        if (user.PhoneNumber != phone)
        {
            changed.Add("phone");
            user.PhoneNumber = phone;
            user.PhoneNumberConfirmed = false;
        }
        if (changed.Count == 0) return Ok(new { user.Id, user.UpdatedAtUtc });
        Audit(user.Id, "Profile updated", after: string.Join(", ", changed));
        user.FullName = request.FullName.Trim();
        user.UpdatedAtUtc = DateTime.UtcNow;
        var result = await userManager.UpdateAsync(user);
        if (!result.Succeeded) return BadRequest(new { message = "Check the name and email format." });
        return Ok(new { user.Id, user.UpdatedAtUtc });
    }

    private async Task InvalidateSessions(ApplicationUser user)
    {
        user.SessionVersion++;
        var now = DateTime.UtcNow;
        await Db.RefreshTokens.Where(t => t.UserId == user.Id && t.RevokedAtUtc == null)
            .ExecuteUpdateAsync(setters => setters.SetProperty(t => t.RevokedAtUtc, now));
    }

    [HttpPatch("{id}/sessions")]
    public async Task<IActionResult> RevokeSessions([StringLength(450)] string id)
    {
        var user = await userManager.FindByIdAsync(id);
        if (user == null) return NotFound();
        await InvalidateSessions(user);
        Audit(user.Id, "Sessions revoked");
        if (!(await userManager.UpdateAsync(user)).Succeeded) return Conflict();
        return Ok(new { user.Id });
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

        if (request.IsActive == false && request.Reason is not ("Policy violation" or "Security review" or "User request"))
            return BadRequest(new { message = "Select a suspension reason." });

        if (user.IsActive != request.IsActive)
        {
            Audit(user.Id, request.IsActive == true ? "Account activated" : "Account suspended",
                before: user.IsActive.ToString(), after: request.IsActive.ToString(), reason: request.Reason);
            user.IsActive = request.IsActive!.Value;
            if (!user.IsActive) await InvalidateSessions(user);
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
            await InvalidateSessions(user);
            Audit(user.Id, request.Assigned == true ? "Role granted" : "Role removed", "Role",
                before: request.Assigned == true ? null : role, after: request.Assigned == true ? role : null);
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

        if (request.Reason is not ("Listing issue" or "Inventory correction" or "Policy violation"))
            return BadRequest();
        if (product.IsActive != request.IsActive || product.IsSuspended != !request.IsActive!.Value)
        {
            Audit(product.VendorId, "Listing availability changed", "Product",
                product.IsSuspended ? "Suspended" : product.IsArchived ? "Archived" : product.IsActive ? "Active" : "Inactive",
                request.IsActive == true ? "Active" : "Suspended", request.Reason, product.Id);
            product.IsActive = request.IsActive!.Value;
            product.IsSuspended = !product.IsActive;
            if (product.IsActive) product.IsArchived = false;
            product.UpdatedAtUtc = DateTime.UtcNow;
            await Db.SaveChangesAsync(ct);
        }
        return Ok(new { product.Id, product.IsActive });
    }
}
