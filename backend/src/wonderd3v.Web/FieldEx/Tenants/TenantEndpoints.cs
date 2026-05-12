using FastEndpoints;
using FluentValidation;
using wonderd3v.Core.FieldExAggregate;
using wonderd3v.Infrastructure.Data;

namespace wonderd3v.Web.FieldEx.Tenants;

public record TenantManagementDto(
  int Id, string Name, string Slug, string? LogoUrl, bool IsActive,
  DateTimeOffset CreatedAt, int MaxCheckInDistanceMeters);

public record CreateTenantRequest(string Name, string Slug);

public record UpdateTenantRequest(string Name, string Slug, int MaxCheckInDistanceMeters);

public class UpdateTenantValidator : Validator<UpdateTenantRequest>
{
  public UpdateTenantValidator()
  {
    RuleFor(x => x.MaxCheckInDistanceMeters)
      .InclusiveBetween(50, 5000)
      .WithMessage("MaxCheckInDistanceMeters must be between 50 and 5000.");
  }
}

// GET /api/fieldex/tenants
public class ListTenantsManagementEndpoint(AppDbContext db) : EndpointWithoutRequest<List<TenantManagementDto>>
{
  public override void Configure() { Get("/api/fieldex/tenants"); Roles("Director"); Claims("tenantId"); }

  public override async Task HandleAsync(CancellationToken ct)
  {
    var tenants = await db.Tenants
      .IgnoreQueryFilters()
      .OrderBy(t => t.Name)
      .Select(t => new TenantManagementDto(
        t.Id, t.Name, t.Slug, t.LogoUrl, t.IsActive, t.CreatedAt,
        t.Settings.MaxCheckInDistanceMeters))
      .ToListAsync(ct);

    await SendOkAsync(tenants, ct);
  }
}

// POST /api/fieldex/tenants
public class CreateTenantEndpoint(AppDbContext db) : Endpoint<CreateTenantRequest, TenantManagementDto>
{
  public override void Configure() { Post("/api/fieldex/tenants"); Roles("Director"); Claims("tenantId"); }

  public override async Task HandleAsync(CreateTenantRequest req, CancellationToken ct)
  {
    if (await db.Tenants.IgnoreQueryFilters().AnyAsync(t => t.Slug == req.Slug, ct))
    {
      AddError(r => r.Slug, "Ya existe un tenant con ese slug.");
      await SendErrorsAsync(409, ct);
      return;
    }

    var tenant = new Tenant
    {
      Name = req.Name,
      Slug = req.Slug,
      IsActive = true,
    };
    db.Tenants.Add(tenant);
    await db.SaveChangesAsync(ct);

    await SendCreatedAtAsync<GetTenantEndpoint>(
      new { id = tenant.Id },
      new TenantManagementDto(tenant.Id, tenant.Name, tenant.Slug, tenant.LogoUrl, tenant.IsActive,
        tenant.CreatedAt, tenant.Settings.MaxCheckInDistanceMeters),
      cancellation: ct);
  }
}

// GET /api/fieldex/tenants/{id} — used as CreatedAt target
public class GetTenantEndpoint(AppDbContext db) : EndpointWithoutRequest<TenantManagementDto>
{
  public override void Configure() { Get("/api/fieldex/tenants/{id}"); Roles("Director"); Claims("tenantId"); }

  public override async Task HandleAsync(CancellationToken ct)
  {
    var id = Route<int>("id");
    var tenant = await db.Tenants.IgnoreQueryFilters().FirstOrDefaultAsync(t => t.Id == id, ct);
    if (tenant == null) { await SendNotFoundAsync(ct); return; }
    await SendOkAsync(new TenantManagementDto(tenant.Id, tenant.Name, tenant.Slug, tenant.LogoUrl,
      tenant.IsActive, tenant.CreatedAt, tenant.Settings.MaxCheckInDistanceMeters), ct);
  }
}

// PUT /api/fieldex/tenants/{id}
public class UpdateTenantEndpoint(AppDbContext db) : Endpoint<UpdateTenantRequest>
{
  public override void Configure() { Put("/api/fieldex/tenants/{id}"); Roles("Director"); Claims("tenantId"); }

  public override async Task HandleAsync(UpdateTenantRequest req, CancellationToken ct)
  {
    var id = Route<int>("id");
    var tenant = await db.Tenants.IgnoreQueryFilters().FirstOrDefaultAsync(t => t.Id == id, ct);
    if (tenant == null) { await SendNotFoundAsync(ct); return; }

    var slugConflict = await db.Tenants.IgnoreQueryFilters()
      .AnyAsync(t => t.Slug == req.Slug && t.Id != id, ct);
    if (slugConflict)
    {
      AddError(r => r.Slug, "Ya existe un tenant con ese slug.");
      await SendErrorsAsync(409, ct);
      return;
    }

    tenant.Name = req.Name;
    tenant.Slug = req.Slug;
    tenant.Settings.MaxCheckInDistanceMeters = req.MaxCheckInDistanceMeters;
    await db.SaveChangesAsync(ct);
    await SendNoContentAsync(ct);
  }
}

// DELETE /api/fieldex/tenants/{id} — soft-delete
public class DeleteTenantEndpoint(AppDbContext db) : EndpointWithoutRequest
{
  public override void Configure() { Delete("/api/fieldex/tenants/{id}"); Roles("Director"); Claims("tenantId"); }

  public override async Task HandleAsync(CancellationToken ct)
  {
    var id = Route<int>("id");
    var tenant = await db.Tenants.IgnoreQueryFilters().FirstOrDefaultAsync(t => t.Id == id, ct);
    if (tenant == null) { await SendNotFoundAsync(ct); return; }

    tenant.IsActive = false;
    await db.SaveChangesAsync(ct);
    await SendNoContentAsync(ct);
  }
}
