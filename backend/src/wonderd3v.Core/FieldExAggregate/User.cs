namespace wonderd3v.Core.FieldExAggregate;

public enum UserRole { Director, Supervisor, Promoter }
public enum UserStatus { Active, Inactive, OnLeave }

public class User : EntityBase, IAggregateRoot
{
  public int TenantId { get; set; }
  public string Name { get; set; } = string.Empty;
  public string Email { get; set; } = string.Empty;
  public string Username { get; set; } = string.Empty;
  public string PasswordHash { get; set; } = string.Empty;
  public UserRole Role { get; set; } = UserRole.Promoter;
  public UserStatus Status { get; set; } = UserStatus.Active;
  public string? Phone { get; set; }
  public string? AvatarUrl { get; set; }
  public int? SupervisorId { get; set; }
  public DateTimeOffset CreatedAt { get; set; } = DateTimeOffset.UtcNow;
  public DateTimeOffset? LastLoginAt { get; set; }
  public string? LastKnownLocation { get; set; } // "lat,lng"
  public bool IsOnline { get; set; } = false;

  public Tenant? Tenant { get; set; }
}
