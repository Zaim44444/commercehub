using System.ComponentModel.DataAnnotations;

namespace CommerceHub.Api.Models;

public class VendorProfile
{
    [Key] public required string UserId { get; set; }
    [MaxLength(150)] public string? StoreName { get; set; }
    [MaxLength(2000)] public string? Description { get; set; }
    [MaxLength(256)] public string? BusinessEmail { get; set; }
    [MaxLength(32)] public string? BusinessPhone { get; set; }
    public bool SellingEnabled { get; set; } = true;
}
