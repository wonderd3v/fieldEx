using System.Security.Claims;
using wonderd3v.Infrastructure.Data;

namespace wonderd3v.Web.FieldEx.Auth;

public record TenantDto(int Id, string Name, string Slug, string? LogoUrl);

public class ListTenantsEndpoint(AppDbContext db) : EndpointWithoutRequest<List<TenantDto>>
{
  public override void Configure()
  {
    Get("/api/fieldex/auth/tenants");
    Claims("tenantId"); // must be logged in
  }

  public override async Task HandleAsync(CancellationToken ct)
  {
    var role = User.FindFirst(ClaimTypes.Role)?.Value;
    var userId = int.Parse(User.FindFirst(ClaimTypes.NameIdentifier)!.Value);
    var tenantId = int.Parse(User.FindFirst("tenantId")!.Value);

    // Directors see all tenants; others only their own
    List<TenantDto> tenants;
    if (role == "Director")
    {
      tenants = await db.Tenants
        .Where(t => t.IsActive)
        .Select(t => new TenantDto(t.Id, t.Name, t.Slug, t.LogoUrl))
        .ToListAsync(ct);
    }
    else
    {
      tenants = await db.Tenants
        .Where(t => t.Id == tenantId && t.IsActive)
        .Select(t => new TenantDto(t.Id, t.Name, t.Slug, t.LogoUrl))
        .ToListAsync(ct);
    }

    await SendOkAsync(tenants, ct);
  }
}
