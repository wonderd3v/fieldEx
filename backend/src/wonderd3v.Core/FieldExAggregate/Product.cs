namespace wonderd3v.Core.FieldExAggregate;

public class Product : EntityBase, IAggregateRoot
{
  public int TenantId { get; set; }
  public string Name { get; set; } = string.Empty;
  public string Code { get; set; } = string.Empty;
  public string? Barcode { get; set; }
  public string? Category { get; set; }
  public string? Brand { get; set; }
  public string? ImageUrl { get; set; }
  public decimal? SuggestedPrice { get; set; }
  public bool IsActive { get; set; } = true;
  public DateTimeOffset CreatedAt { get; set; } = DateTimeOffset.UtcNow;

  public Tenant? Tenant { get; set; }
}
