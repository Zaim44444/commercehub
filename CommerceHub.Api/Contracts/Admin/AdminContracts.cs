using System.ComponentModel.DataAnnotations;

namespace CommerceHub.Api.Contracts.Admin;

public record DashboardStats(int TotalUsers, int TotalCustomers, int TotalVendors,
    int TotalProducts, int ActiveUsers, int InactiveUsers, int TotalAdmins);

public record RegistrationDay(DateOnly Date, int Users, int Products);
public record Trends(int PreviousUsers, int PreviousProducts, RegistrationDay[] Days);

public record PageResult<T>(List<T> Items, int Page, int PageSize, int TotalCount)
{
    public int TotalPages => (int)Math.Ceiling(TotalCount / (double)PageSize);
}

public record Account(string Id, string FullName, string? Email, bool IsActive,
    DateTime CreatedAtUtc, string[] Roles, bool EmailConfirmed, Guid? AvatarId, string? StoreName, bool? SellingEnabled);

public record ProfileChange(
    [Required, StringLength(150)] string FullName,
    [Required, EmailAddress, StringLength(256)] string Email,
    [Phone, StringLength(32)] string? PhoneNumber);

public record InventoryItem(int Id, string Name, decimal Price, string PriceText, int StockQuantity, bool IsActive, bool IsSuspended, bool IsArchived,
    string? Description, DateTime CreatedAtUtc, DateTime? UpdatedAtUtc, Guid? ImageId);
public record Inventory(int ActiveProducts, int InactiveProducts, PageResult<InventoryItem> Products, StoreDetails Store);
public record StoreDetails(string? Description, string? BusinessEmail, string? BusinessPhone, Guid? LogoId, Guid? BannerId);
public record StoreChange([Required, StringLength(150)] string StoreName,
    [StringLength(2000)] string? Description, [EmailAddress, StringLength(256)] string? BusinessEmail,
    [Phone, StringLength(32)] string? BusinessPhone);
public record ProductChange([Required] Products.CreateProductRequest Product,
    [Required, AllowedValues("Listing issue", "Inventory correction", "Policy violation")] string Reason,
    DateTime? PreviousUpdate);
public record AuditItem(string AdministratorId, string UserId, string EntityType, int? ProductId,
    string Action, string? Reason, string? Before, string? After, DateTime CreatedAtUtc);
public record AccountDetails(Account User, Inventory? Inventory, string? PhoneNumber, DateTime? UpdatedAtUtc, List<AuditItem> History);
public record StatusChange([Required] bool? IsActive,
    [AllowedValues(null, "Policy violation", "Security review", "User request", "Listing issue", "Inventory correction")]
    string? Reason = null);
public record RoleChange([Required] bool? Assigned);

public class UserQuery
{
    [Range(1, 1_000_000)]
    public int Page { get; init; } = 1;
    [Range(1, 100)]
    public int PageSize { get; init; } = 20;
    [StringLength(100)]
    public string? Search { get; init; }
    [AllowedValues(null, "Admin", "Vendor", "Customer")]
    public string? Role { get; init; }
    public bool? IsActive { get; init; }
    [Required, AllowedValues("newest", "oldest", "name", "nameDesc")]
    public string Sort { get; init; } = "newest";
}
