using System.ComponentModel.DataAnnotations;
using CommerceHub.Api.Contracts.Admin;
using CommerceHub.Api.Data;
using CommerceHub.Api.Models;
using Microsoft.AspNetCore.Identity;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

namespace CommerceHub.Api.Controllers;

[Route("api/vendor")]
public class VendorAccountController(ApplicationDbContext context, UserManager<ApplicationUser> users)
    : VendorControllerBase(context)
{
    public record Contact([Required, StringLength(150)] string FullName, [Phone, StringLength(32)] string? PhoneNumber);
    public record PasswordRequest([Required, StringLength(512)] string CurrentPassword,
        [Required, StringLength(512)] string NewPassword);
    public record StoreView(string? StoreName, string? Description, string? BusinessEmail, string? BusinessPhone,
        bool SellingEnabled, Guid? LogoId, Guid? BannerId);

    [HttpGet("profile")]
    public async Task<IActionResult> Profile(CancellationToken ct)
    {
        return Ok(await Db.Users.Where(u => u.Id == Owner).Select(u => new {
            u.FullName, u.Email, u.PhoneNumber, u.EmailConfirmed, u.CreatedAtUtc, u.IsActive,
            AvatarId = Db.ManagedImages.Where(i => i.UserId == u.Id && i.Slot == "avatar")
                .Select(i => (Guid?)i.Id).FirstOrDefault()
        }).SingleAsync(ct));
    }

    [HttpPatch("profile")]
    public async Task<IActionResult> Edit(Contact request)
    {
        var user = await users.FindByIdAsync(Owner);
        if (user == null) return Unauthorized();
        user.FullName = request.FullName.Trim();
        var phone = request.PhoneNumber?.Trim();
        if (phone != user.PhoneNumber) user.PhoneNumberConfirmed = false;
        user.PhoneNumber = phone;
        user.UpdatedAtUtc = DateTime.UtcNow;
        var result = await users.UpdateAsync(user);
        if (!result.Succeeded) return Conflict(new { message = "Account changed. Refresh and retry." });
        return Ok(new { user.FullName });
    }

    [HttpPost("password")]
    public async Task<IActionResult> Password(PasswordRequest request, CancellationToken ct)
    {
        var user = await users.FindByIdAsync(Owner);
        if (user == null) return Unauthorized();
        if (request.CurrentPassword == request.NewPassword)
            return BadRequest(new { message = "Choose a different password." });
        user.SessionVersion++;
        var result = await users.ChangePasswordAsync(user, request.CurrentPassword, request.NewPassword);
        if (!result.Succeeded)
            return BadRequest(new { message = string.Join(" ", result.Errors.Select(e => e.Description)) });
        await Db.RefreshTokens.Where(t => t.UserId == Owner && t.RevokedAtUtc == null)
            .ExecuteUpdateAsync(set => set.SetProperty(t => t.RevokedAtUtc, DateTime.UtcNow), ct);
        return Ok(new { changed = true });
    }

    [HttpGet("store")]
    public async Task<IActionResult> Store(CancellationToken ct)
    {
        var store = await Db.VendorProfiles.AsNoTracking().SingleOrDefaultAsync(v => v.UserId == Owner, ct);
        var images = await Db.ManagedImages.Where(i => i.UserId == Owner && i.ProductId == null)
            .Select(i => new { i.Slot, i.Id }).ToDictionaryAsync(i => i.Slot, i => (Guid?)i.Id, ct);
        return Ok(new StoreView(store?.StoreName, store?.Description, store?.BusinessEmail, store?.BusinessPhone,
            store?.SellingEnabled ?? true, images.GetValueOrDefault("logo"), images.GetValueOrDefault("banner")));
    }

    [HttpPatch("store")]
    public async Task<IActionResult> EditStore(StoreChange request, CancellationToken ct)
    {
        if (await Restricted(ct)) return Blocked();
        var store = await Db.VendorProfiles.FindAsync([Owner], ct)
            ?? Db.VendorProfiles.Add(new VendorProfile { UserId = Owner }).Entity;
        store.StoreName = request.StoreName.Trim();
        store.Description = request.Description?.Trim();
        store.BusinessEmail = request.BusinessEmail?.Trim();
        store.BusinessPhone = request.BusinessPhone?.Trim();
        await Db.SaveChangesAsync(ct);
        return Ok(new { store.StoreName });
    }
}
