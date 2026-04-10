using System.Security.Claims;
using Microsoft.AspNetCore.SignalR;
using wonderd3v.Core.FieldExAggregate;
using wonderd3v.Infrastructure.Data;
using wonderd3v.Web.FieldEx.Monitor;

namespace wonderd3v.Web.FieldEx.Visits;

public record VisitDto(int Id, int UserId, string UserName, int PointOfSaleId, string PdvName, string PdvAddress,
  string PlannedDate, string Status, DateTimeOffset? CheckInAt, DateTimeOffset? CheckOutAt, int? Score, string? Notes);

public record CreateVisitRequest(int UserId, int PointOfSaleId, int? SurveyId, string PlannedDate);
public record CheckInRequest(double Latitude, double Longitude);
public record CheckOutRequest(double Latitude, double Longitude, string? Notes, int? PerfectStoreScore, List<AnswerDto>? Answers);
public record AnswerDto(int QuestionId, string? TextValue, decimal? NumericValue, bool? BoolValue);

public class ListVisitsEndpoint(AppDbContext db) : EndpointWithoutRequest<List<VisitDto>>
{
  public override void Configure() { Get("/api/fieldex/visits"); Claims("tenantId"); }
  public override async Task HandleAsync(CancellationToken ct)
  {
    var tenantId = int.Parse(User.FindFirst("tenantId")!.Value);
    var role = User.FindFirst(ClaimTypes.Role)?.Value;
    var userId = int.Parse(User.FindFirst(ClaimTypes.NameIdentifier)!.Value);

    var dateStr = Query<string?>("date", isRequired: false);
    var targetDate = dateStr != null ? DateOnly.Parse(dateStr) : DateOnly.FromDateTime(DateTime.Today);

    var query = db.Visits
      .Include(v => v.User)
      .Include(v => v.PointOfSale)
      .Where(v => v.TenantId == tenantId && v.PlannedDate == targetDate);

    if (role == "Promoter") query = query.Where(v => v.UserId == userId);

    var visits = await query.OrderBy(v => v.Status).ThenBy(v => v.PointOfSale!.Name).ToListAsync(ct);

    var result = visits.Select(v => new VisitDto(
      v.Id, v.UserId, v.User?.Name ?? "", v.PointOfSaleId, v.PointOfSale?.Name ?? "", v.PointOfSale?.Address ?? "",
      v.PlannedDate.ToString("yyyy-MM-dd"), v.Status.ToString(), v.CheckInAt, v.CheckOutAt, v.PerfectStoreScore, v.Notes
    )).ToList();
    await SendOkAsync(result, ct);
  }
}

public class CreateVisitEndpoint(AppDbContext db) : Endpoint<CreateVisitRequest, VisitDto>
{
  public override void Configure() { Post("/api/fieldex/visits"); Claims("tenantId"); }
  public override async Task HandleAsync(CreateVisitRequest req, CancellationToken ct)
  {
    var tenantId = int.Parse(User.FindFirst("tenantId")!.Value);
    var visit = new Visit
    {
      TenantId = tenantId, UserId = req.UserId, PointOfSaleId = req.PointOfSaleId,
      SurveyId = req.SurveyId, PlannedDate = DateOnly.Parse(req.PlannedDate), Status = VisitStatus.Scheduled
    };
    db.Visits.Add(visit);
    await db.SaveChangesAsync(ct);
    var pdv = await db.PointsOfSale.FindAsync([req.PointOfSaleId], ct);
    var user = await db.FieldUsers.FindAsync([req.UserId], ct);
    await SendCreatedAtAsync("/api/fieldex/visits/" + visit.Id,
      new VisitDto(visit.Id, visit.UserId, user?.Name ?? "", visit.PointOfSaleId, pdv?.Name ?? "", pdv?.Address ?? "", req.PlannedDate, "Scheduled", null, null, null, null),
      cancellation: ct);
  }
}

public class CheckInEndpoint(AppDbContext db, IHubContext<FieldMonitorHub> hub) : Endpoint<CheckInRequest>
{
  public override void Configure() { Post("/api/fieldex/visits/{id}/checkin"); Claims("tenantId"); }
  public override async Task HandleAsync(CheckInRequest req, CancellationToken ct)
  {
    var tenantId = int.Parse(User.FindFirst("tenantId")!.Value);
    var id = Route<int>("id");
    var visit = await db.Visits
      .Include(v => v.User)
      .Include(v => v.PointOfSale)
      .FirstOrDefaultAsync(v => v.Id == id && v.TenantId == tenantId, ct);
    if (visit == null) { await SendNotFoundAsync(ct); return; }

    visit.Status = VisitStatus.InProgress;
    visit.CheckInAt = DateTimeOffset.UtcNow;
    visit.CheckInLatitude = req.Latitude;
    visit.CheckInLongitude = req.Longitude;
    await db.SaveChangesAsync(ct);

    await hub.Clients.All.SendAsync("VisitStatusChanged", new VisitStatusChangedEvent(
      visit.Id, visit.UserId, visit.User?.Name ?? "",
      visit.PointOfSaleId, visit.PointOfSale?.Name ?? "",
      "InProgress", req.Latitude, req.Longitude, DateTimeOffset.UtcNow
    ), ct);

    await SendNoContentAsync(ct);
  }
}

public class CheckOutEndpoint(AppDbContext db, IHubContext<FieldMonitorHub> hub) : Endpoint<CheckOutRequest>
{
  public override void Configure() { Post("/api/fieldex/visits/{id}/checkout"); Claims("tenantId"); }
  public override async Task HandleAsync(CheckOutRequest req, CancellationToken ct)
  {
    var tenantId = int.Parse(User.FindFirst("tenantId")!.Value);
    var id = Route<int>("id");
    var visit = await db.Visits
      .Include(v => v.User)
      .Include(v => v.PointOfSale)
      .FirstOrDefaultAsync(v => v.Id == id && v.TenantId == tenantId, ct);
    if (visit == null) { await SendNotFoundAsync(ct); return; }

    visit.Status = VisitStatus.Completed;
    visit.CheckOutAt = DateTimeOffset.UtcNow;
    visit.CheckOutLatitude = req.Latitude;
    visit.CheckOutLongitude = req.Longitude;
    visit.Notes = req.Notes;
    visit.PerfectStoreScore = req.PerfectStoreScore;

    if (req.Answers != null)
    {
      foreach (var a in req.Answers)
        visit.AddResponse(new SurveyResponse { QuestionId = a.QuestionId, TextValue = a.TextValue, NumericValue = a.NumericValue, BoolValue = a.BoolValue });
    }

    var pdv = await db.PointsOfSale.FindAsync([visit.PointOfSaleId], ct);
    if (pdv != null) pdv.LastVisitAt = DateTimeOffset.UtcNow;

    await db.SaveChangesAsync(ct);

    await hub.Clients.All.SendAsync("VisitStatusChanged", new VisitStatusChangedEvent(
      visit.Id, visit.UserId, visit.User?.Name ?? "",
      visit.PointOfSaleId, visit.PointOfSale?.Name ?? "",
      "Completed", req.Latitude, req.Longitude, DateTimeOffset.UtcNow
    ), ct);

    await SendNoContentAsync(ct);
  }
}
