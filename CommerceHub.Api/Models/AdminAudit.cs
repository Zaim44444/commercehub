using System.ComponentModel.DataAnnotations;

namespace CommerceHub.Api.Models;

public class AdminAudit
{
    public long Id { get; init; }
    public required string AdministratorId { get; init; }
    public required string UserId { get; init; }
    public int? ProductId { get; init; }
    [MaxLength(24)] public required string EntityType { get; init; }
    [MaxLength(80)] public required string Action { get; init; }
    [MaxLength(64)] public string? Reason { get; init; }
    [MaxLength(256)] public string? Before { get; init; }
    [MaxLength(256)] public string? After { get; init; }
    public DateTime CreatedAtUtc { get; init; } = DateTime.UtcNow;
}
