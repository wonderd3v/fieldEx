using System.Security.Claims;
using wonderd3v.Core.FieldExAggregate;
using wonderd3v.Infrastructure.Data;

namespace wonderd3v.Web.FieldEx.PointsOfSale;

public record PdvDto(int Id, string Name, string Code, string Address, string? City, string? Channel, string? Profile,
  double? Latitude, double? Longitude, string Status, int? AssignedUserId, string? AssignedUserName, DateTimeOffset? LastVisitAt, int? LastScore);

public record CreatePdvRequest(string Name, string Code, string Address, string? City, string? Channel, string? Profile,
  double? Latitude, double? Longitude, int? AssignedUserId, string? ContactName, string? ContactPhone);

public record UpdatePdvRequest(string Name, string Address, string? City, string? Channel, string? Profile,
  double? Latitude, double? Longitude, int? AssignedUserId, string Status);

// GET /api/fieldex/pdvs
public class ListPdvsEndpoint(AppDbContext db) : EndpointWithoutRequest<List<PdvDto>>
{
  public override void Configure() { Get("/api/fieldex/pdvs"); Claims("tenantId"); }
  public override async Task HandleAsync(CancellationToken ct)
  {
    var tenantId = int.Parse(User.FindFirst("tenantId")!.Value);
    var pdvs = await db.PointsOfSale
      .Where(p => p.TenantId == tenantId)
      .OrderBy(p => p.Name)
      .ToListAsync(ct);

    var userIds = pdvs.Where(p => p.AssignedUserId.HasValue).Select(p => p.AssignedUserId!.Value).Distinct();
    var users = await db.FieldUsers.Where(u => userIds.Contains(u.Id)).ToDictionaryAsync(u => u.Id, u => u.Name, ct);

    // Latest scores per PDV
    var today = DateOnly.FromDateTime(DateTime.Today);
    var scores = await db.Visits
      .Where(v => v.TenantId == tenantId && v.PerfectStoreScore.HasValue)
      .GroupBy(v => v.PointOfSaleId)
      .Select(g => new { PdvId = g.Key, Score = g.OrderByDescending(v => v.CheckInAt).First().PerfectStoreScore })
      .ToDictionaryAsync(x => x.PdvId, x => x.Score, ct);

    var result = pdvs.Select(p => new PdvDto(
      p.Id, p.Name, p.Code, p.Address, p.City, p.Channel, p.Profile,
      p.Latitude, p.Longitude, p.Status.ToString(),
      p.AssignedUserId, p.AssignedUserId.HasValue ? users.GetValueOrDefault(p.AssignedUserId.Value) : null,
      p.LastVisitAt, scores.GetValueOrDefault(p.Id)
    )).ToList();

    await SendOkAsync(result, ct);
  }
}

// GET /api/fieldex/pdvs/{id}
public class GetPdvEndpoint(AppDbContext db) : EndpointWithoutRequest<PdvDto>
{
  public override void Configure() { Get("/api/fieldex/pdvs/{id}"); Claims("tenantId"); }
  public override async Task HandleAsync(CancellationToken ct)
  {
    var tenantId = int.Parse(User.FindFirst("tenantId")!.Value);
    var id = Route<int>("id");
    var p = await db.PointsOfSale.FirstOrDefaultAsync(x => x.Id == id && x.TenantId == tenantId, ct);
    if (p == null) { await SendNotFoundAsync(ct); return; }
    var userName = p.AssignedUserId.HasValue ? (await db.FieldUsers.FindAsync([p.AssignedUserId.Value], ct))?.Name : null;
    await SendOkAsync(new PdvDto(p.Id, p.Name, p.Code, p.Address, p.City, p.Channel, p.Profile, p.Latitude, p.Longitude, p.Status.ToString(), p.AssignedUserId, userName, p.LastVisitAt, null), ct);
  }
}

// POST /api/fieldex/pdvs
public class CreatePdvEndpoint(AppDbContext db) : Endpoint<CreatePdvRequest, PdvDto>
{
  public override void Configure() { Post("/api/fieldex/pdvs"); Claims("tenantId"); Roles("Director", "Supervisor"); }
  public override async Task HandleAsync(CreatePdvRequest req, CancellationToken ct)
  {
    var tenantId = int.Parse(User.FindFirst("tenantId")!.Value);
    var pdv = new PointOfSale
    {
      TenantId = tenantId, Name = req.Name, Code = req.Code, Address = req.Address,
      City = req.City, Channel = req.Channel, Profile = req.Profile,
      Latitude = req.Latitude, Longitude = req.Longitude,
      AssignedUserId = req.AssignedUserId, ContactName = req.ContactName,
      ContactPhone = req.ContactPhone, Status = PdvStatus.Active
    };
    db.PointsOfSale.Add(pdv);
    await db.SaveChangesAsync(ct);
    await SendCreatedAtAsync<GetPdvEndpoint>(new { id = pdv.Id }, new PdvDto(pdv.Id, pdv.Name, pdv.Code, pdv.Address, pdv.City, pdv.Channel, pdv.Profile, pdv.Latitude, pdv.Longitude, pdv.Status.ToString(), pdv.AssignedUserId, null, null, null), cancellation: ct);
  }
}

// PUT /api/fieldex/pdvs/{id}
public class UpdatePdvEndpoint(AppDbContext db) : Endpoint<UpdatePdvRequest>
{
  public override void Configure() { Put("/api/fieldex/pdvs/{id}"); Claims("tenantId"); Roles("Director", "Supervisor"); }
  public override async Task HandleAsync(UpdatePdvRequest req, CancellationToken ct)
  {
    var tenantId = int.Parse(User.FindFirst("tenantId")!.Value);
    var id = Route<int>("id");
    var pdv = await db.PointsOfSale.FirstOrDefaultAsync(x => x.Id == id && x.TenantId == tenantId, ct);
    if (pdv == null) { await SendNotFoundAsync(ct); return; }
    pdv.Name = req.Name; pdv.Address = req.Address; pdv.City = req.City;
    pdv.Channel = req.Channel; pdv.Profile = req.Profile;
    pdv.Latitude = req.Latitude; pdv.Longitude = req.Longitude;
    pdv.AssignedUserId = req.AssignedUserId;
    pdv.Status = Enum.Parse<PdvStatus>(req.Status, true);
    await db.SaveChangesAsync(ct);
    await SendNoContentAsync(ct);
  }
}

// DELETE /api/fieldex/pdvs/{id}
public class DeletePdvEndpoint(AppDbContext db) : EndpointWithoutRequest
{
  public override void Configure() { Delete("/api/fieldex/pdvs/{id}"); Claims("tenantId"); Roles("Director", "Supervisor"); }
  public override async Task HandleAsync(CancellationToken ct)
  {
    var tenantId = int.Parse(User.FindFirst("tenantId")!.Value);
    var id = Route<int>("id");
    var pdv = await db.PointsOfSale.FirstOrDefaultAsync(x => x.Id == id && x.TenantId == tenantId, ct);
    if (pdv == null) { await SendNotFoundAsync(ct); return; }
    db.PointsOfSale.Remove(pdv);
    await db.SaveChangesAsync(ct);
    await SendNoContentAsync(ct);
  }
}
