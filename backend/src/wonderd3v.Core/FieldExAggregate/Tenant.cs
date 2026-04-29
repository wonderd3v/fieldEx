namespace wonderd3v.Core.FieldExAggregate;

public class Tenant : EntityBase, IAggregateRoot
{
  public string Name { get; set; } = string.Empty;
  public string Slug { get; set; } = string.Empty;
  public string? LogoUrl { get; set; }
  public bool IsActive { get; set; } = true;
  public DateTimeOffset CreatedAt { get; set; } = DateTimeOffset.UtcNow;
  public TenantSettings Settings { get; set; } = new();

  private readonly List<User> _users = [];
  private readonly List<PointOfSale> _pointsOfSale = [];

  public IReadOnlyCollection<User> Users => _users.AsReadOnly();
  public IReadOnlyCollection<PointOfSale> PointsOfSale => _pointsOfSale.AsReadOnly();
}
