using System.ComponentModel.DataAnnotations;

namespace CommerceHub.Api.Models;

public class ManagedImage
{
    public Guid Id { get; set; } = Guid.NewGuid();
    public required string UserId { get; set; }
    public int? ProductId { get; set; }
    [MaxLength(12)] public required string Slot { get; set; }
    public int DisplayOrder { get; set; }
    public byte[]? Content { get; set; }
    [MaxLength(96)] public string? RelativePath { get; set; }
    [MaxLength(16)] public string? ContentType { get; set; }
    public int? SizeBytes { get; set; }
}
