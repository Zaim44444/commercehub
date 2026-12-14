using System.ComponentModel.DataAnnotations;

namespace CommerceHub.Api.Models;

public class ManagedImage
{
    public Guid Id { get; set; } = Guid.NewGuid();
    public required string UserId { get; set; }
    public int? ProductId { get; set; }
    [MaxLength(12)] public required string Slot { get; set; }
    public required byte[] Content { get; set; }
}
