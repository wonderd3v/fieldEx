using System.Security.Claims;
using wonderd3v.Infrastructure.Data;

namespace wonderd3v.Web.FieldEx.Auth;

public record SwitchTenantRequest(int TenantId);
public record SwitchTenantResponse(string AccessToken, int Id, string Username, string Name, string Role, int TenantId, string TenantName);

public class SwitchTenantEndpoint(AppDbContext db, IConfiguration config) : Endpoint<SwitchTenantRequest, SwitchTenantResponse>
{
  public override void Configure()
  {
    Post("/api/fieldex/auth/switch-tenant");
    Claims("tenantId");
    Roles("Director");
  }

  public override async Task HandleAsync(SwitchTenantRequest req, CancellationToken ct)
  {
    var tenant = await db.Tenants.IgnoreQueryFilters()
      .FirstOrDefaultAsync(t => t.Id == req.TenantId && t.IsActive, ct);

    if (tenant == null)
    {
      await SendNotFoundAsync(ct);
      return;
    }

    var userId = int.Parse(User.FindFirst(ClaimTypes.NameIdentifier)!.Value);
    var user = await db.FieldUsers.FirstOrDefaultAsync(u => u.Id == userId, ct);

    if (user == null)
    {
      await SendUnauthorizedAsync(ct);
      return;
    }

    var token = LoginEndpoint.GenerateToken(user, config, overrideTenantId: req.TenantId);
    await SendOkAsync(new SwitchTenantResponse(token, user.Id, user.Username, user.Name, user.Role.ToString(), tenant.Id, tenant.Name), ct);
  }
}
