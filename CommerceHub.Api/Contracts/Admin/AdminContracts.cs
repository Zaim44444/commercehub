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
    DateTime CreatedAtUtc, string[] Roles);

public record InventoryItem(int Id, string Name, decimal Price, int StockQuantity, bool IsActive);
public record Inventory(int ActiveProducts, int InactiveProducts, PageResult<InventoryItem> Products);
public record AccountDetails(Account User, Inventory? Inventory);
public record StatusChange([Required] bool? IsActive);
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
