using System.Data;
using System.IdentityModel.Tokens.Jwt;
using CommerceHub.Api.Data;
using CommerceHub.Api.Models;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.Mvc.Filters;
using Microsoft.EntityFrameworkCore;

namespace CommerceHub.Api.Controllers;

[ApiController]
[Authorize(Roles = "Vendor")]
public abstract class VendorControllerBase(ApplicationDbContext context) : Controller
{
    protected ApplicationDbContext Db { get; } = context;
    protected string Owner => User.FindFirst(JwtRegisteredClaimNames.Sub)!.Value;
    protected IQueryable<Product> Owned => Db.Products.Where(p => p.VendorId == Owner);

    protected Task<bool> Restricted(CancellationToken ct) =>
        Db.VendorProfiles.AnyAsync(v => v.UserId == Owner && !v.SellingEnabled, ct);

    protected IActionResult Blocked() => StatusCode(403, new { message = "Selling or listing changes are restricted by an administrator." });

    public override async Task OnActionExecutionAsync(ActionExecutingContext action, ActionExecutionDelegate next)
    {
        var ct = HttpContext.RequestAborted;
        await using var transaction = HttpMethods.IsGet(Request.Method) ? null :
            await Db.Database.BeginTransactionAsync(IsolationLevel.Serializable, ct);
        var id = User.FindFirst(JwtRegisteredClaimNames.Sub)?.Value;
        if (string.IsNullOrWhiteSpace(id)) { action.Result = Unauthorized(); return; }
        var version = User.FindFirst("sv")?.Value ?? "0";
        var current = await (
            from u in Db.Users join m in Db.UserRoles on u.Id equals m.UserId
            join role in Db.Roles on m.RoleId equals role.Id
            where u.Id == id && role.NormalizedName == "VENDOR" && u.IsActive
            select (int?)u.SessionVersion
        ).SingleOrDefaultAsync(ct);
        if (current == null || current.Value.ToString(System.Globalization.CultureInfo.InvariantCulture) != version)
        {
            action.Result = Forbid();
            return;
        }
        var result = await next();
        if (transaction != null && result.Exception == null && result.Result is ObjectResult { StatusCode: >= 200 and < 300 })
            await transaction.CommitAsync(ct);
    }
}
