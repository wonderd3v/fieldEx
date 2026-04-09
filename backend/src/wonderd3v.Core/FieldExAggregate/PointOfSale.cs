namespace wonderd3v.Core.FieldExAggregate;

public enum PdvStatus { Active, Inactive, Pending }

public class PointOfSale : EntityBase, IAggregateRoot
{
  public int TenantId { get; set; }
  public string Name { get; set; } = string.Empty;
  public string Code { get; set; } = string.Empty;
  public string Address { get; set; } = string.Empty;
  public string? City { get; set; }
  public string? State { get; set; }
  public double? Latitude { get; set; }
  public double? Longitude { get; set; }
  public string? Channel { get; set; }     // Supermarket, Pharmacy, etc.
  public string? Profile { get; set; }     // A, B, C tier
  public string? ContactName { get; set; }
  public string? ContactPhone { get; set; }
  public PdvStatus Status { get; set; } = PdvStatus.Active;
  public int? AssignedUserId { get; set; }
  public DateTimeOffset CreatedAt { get; set; } = DateTimeOffset.UtcNow;
  public DateTimeOffset? LastVisitAt { get; set; }

  public Tenant? Tenant { get; set; }
}
