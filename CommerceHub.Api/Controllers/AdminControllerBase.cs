using System.Data;
using System.IdentityModel.Tokens.Jwt;
using CommerceHub.Api.Data;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.Mvc.Filters;
using Microsoft.EntityFrameworkCore;

namespace CommerceHub.Api.Controllers;

[ApiController]
[Authorize(Roles = "Admin")]
public abstract class AdminControllerBase(ApplicationDbContext context) : Controller
{
    protected ApplicationDbContext Db { get; } = context;
    protected string AdminId => User.FindFirst(JwtRegisteredClaimNames.Sub)!.Value;

    public override async Task OnActionExecutionAsync(
        ActionExecutingContext action, ActionExecutionDelegate next)
    {
        var ct = HttpContext.RequestAborted;
        // Keep the acting administrator active throughout each write, even
        // when two administrators try to deactivate each other concurrently.
        await using var transaction = HttpMethods.IsGet(Request.Method)
            ? null
            : await Db.Database.BeginTransactionAsync(IsolationLevel.Serializable, ct);

        var id = User.FindFirst(JwtRegisteredClaimNames.Sub)?.Value;
        if (string.IsNullOrWhiteSpace(id))
        {
            action.Result = Unauthorized();
            return;
        }

        var allowed = await (
            from user in Db.Users
            join membership in Db.UserRoles on user.Id equals membership.UserId
            join role in Db.Roles on membership.RoleId equals role.Id
            where user.Id == id && user.IsActive && role.NormalizedName == "ADMIN"
            select user.Id
        ).AnyAsync(ct);

        if (!allowed)
        {
            action.Result = Forbid();
            return;
        }

        var result = await next();
        if (transaction != null && result.Exception == null && result.Result is OkObjectResult)
        {
            await transaction.CommitAsync(ct);
        }
    }
}
