using System.ComponentModel.DataAnnotations;
using CommerceHub.Api.Data;
using CommerceHub.Api.Models;

namespace CommerceHub.Api.Contracts.Products;

public record Listing(int Id, string Name, string? Description, decimal Price, string PriceText,
    int StockQuantity, bool IsActive, bool IsSuspended, bool IsArchived,
    DateTime CreatedAtUtc, DateTime? UpdatedAtUtc, Guid? ImageId)
{
    public Guid[]? ImageIds { get; init; }
}

public record DayCount(DateOnly Date, int Count);
public record SellerSummary(string FullName, string? StoreName, Guid? LogoId, bool SellingEnabled,
    int Total, int Active, int Inactive, int Low, int Empty, DayCount[] Days, List<Listing> Recent);

public static class SellerQueries
{
    public const int LowStock = 5;

    public static IQueryable<Listing> Listings(this IQueryable<Product> products, ApplicationDbContext db) =>
        products.Select(p => new Listing(p.Id, p.Name, p.Description, p.Price,
            p.Price.ToString("F2", System.Globalization.CultureInfo.InvariantCulture),
            p.StockQuantity, p.IsActive, p.IsSuspended, p.IsArchived,
            p.CreatedAtUtc, p.UpdatedAtUtc,
            db.ManagedImages.Where(i => i.ProductId == p.Id && i.UserId == p.VendorId && i.Slot == "product")
                .OrderBy(i => i.DisplayOrder).Select(i => (Guid?)i.Id).FirstOrDefault()));
}


public record ListingChange([Required] CreateProductRequest Product, DateTime? PreviousUpdate);
public record ListingState([Required] bool? Value, DateTime? PreviousUpdate);
public record StockChange([Required, Range(0, int.MaxValue)] int? Quantity, DateTime? PreviousUpdate);
public record ListingPage(List<Listing> Items, int Page, int PageSize, int TotalCount, int TotalPages, bool SellingEnabled);
