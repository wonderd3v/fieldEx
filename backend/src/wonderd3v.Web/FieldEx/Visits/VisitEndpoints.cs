using System.Security.Claims;
using Microsoft.AspNetCore.SignalR;
using wonderd3v.Core.FieldExAggregate;
using wonderd3v.Infrastructure.Data;
using wonderd3v.Web.FieldEx.Monitor;

namespace wonderd3v.Web.FieldEx.Visits;

public record VisitDto(int Id, int UserId, string UserName, int PointOfSaleId, string PdvName, string PdvAddress,
  string PlannedDate, string Status, DateTimeOffset? CheckInAt, DateTimeOffset? CheckOutAt, int? Score, string? Notes,
  int? ItineraryId, bool? CheckInGeoWarning, double? CheckInDistanceMeters);

public record CreateVisitRequest(int UserId, int PointOfSaleId, int? SurveyId, string PlannedDate, int[]? TaskTemplateIds);
public record UpdateVisitRequest(int UserId, int PointOfSaleId, string PlannedDate);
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

    if (role == nameof(UserRole.Promoter)) query = query.Where(v => v.UserId == userId);

    var visits = await query.OrderBy(v => v.Status).ThenBy(v => v.PointOfSale!.Name).ToListAsync(ct);

    var result = visits.Select(v => new VisitDto(
      v.Id, v.UserId, v.User?.Name ?? "", v.PointOfSaleId, v.PointOfSale?.Name ?? "", v.PointOfSale?.Address ?? "",
      v.PlannedDate.ToString("yyyy-MM-dd"), v.Status.ToString(), v.CheckInAt, v.CheckOutAt, v.PerfectStoreScore, v.Notes,
      v.ItineraryId, v.CheckInGeoWarning, v.CheckInDistanceMeters
    )).ToList();
    await SendOkAsync(result, ct);
  }
}

public class CreateVisitEndpoint(AppDbContext db) : Endpoint<CreateVisitRequest, VisitDto>
{
  public override void Configure()
  {
    Post("/api/fieldex/visits");
    Claims("tenantId");
    Roles("Director", "Supervisor");
  }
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

    if (req.TaskTemplateIds != null && req.TaskTemplateIds.Length > 0)
    {
      var templates = await db.TaskTemplates
        .Where(t => req.TaskTemplateIds.Contains(t.Id) && t.IsActive && t.TenantId == tenantId)
        .ToListAsync(ct);
      foreach (var tmpl in templates.OrderBy(t => t.Order))
      {
        db.VisitTasks.Add(new VisitTask
        {
          VisitId = visit.Id,
          Type = tmpl.Type,
          Title = tmpl.Title,
          Description = tmpl.Description,
          IsRequired = tmpl.IsRequired,
          MinPhotos = tmpl.MinPhotos,
          NumericUnit = tmpl.NumericUnit,
          Order = tmpl.Order,
          Status = VisitTaskStatus.Pending,
          IsSystemTask = false
        });
      }
      await db.SaveChangesAsync(ct);
    }

    var pdv = await db.PointsOfSale.FindAsync([req.PointOfSaleId], ct);
    var user = await db.FieldUsers.FindAsync([req.UserId], ct);
    await SendAsync(new VisitDto(visit.Id, visit.UserId, user?.Name ?? "", visit.PointOfSaleId, pdv?.Name ?? "", pdv?.Address ?? "", req.PlannedDate, "Scheduled", null, null, null, null, null, null, null),
      201, ct);
  }
}

public class UpdateVisitEndpoint(AppDbContext db) : Endpoint<UpdateVisitRequest, VisitDto>
{
  public override void Configure()
  {
    Put("/api/fieldex/visits/{id}");
    Claims("tenantId");
    Roles("Director", "Supervisor");
  }

  public override async Task HandleAsync(UpdateVisitRequest req, CancellationToken ct)
  {
    var tenantId = int.Parse(User.FindFirst("tenantId")!.Value);
    var id = Route<int>("id");

    var visit = await db.Visits.FirstOrDefaultAsync(v => v.Id == id && v.TenantId == tenantId, ct);
    if (visit is null) { await SendNotFoundAsync(ct); return; }
    if (visit.Status != VisitStatus.Scheduled)
    {
      AddError("visit", "Visit is not in Scheduled status.");
      await SendErrorsAsync(409, ct);
      return;
    }

    var pdv = await db.PointsOfSale.FirstOrDefaultAsync(p => p.Id == req.PointOfSaleId && p.TenantId == tenantId, ct);
    if (pdv is null)
    {
      AddError("pointOfSaleId", "Point of sale not found in this tenant.");
      await SendErrorsAsync(400, ct);
      return;
    }

    var user = await db.FieldUsers.FirstOrDefaultAsync(u => u.Id == req.UserId && u.TenantId == tenantId, ct);
    if (user is null)
    {
      AddError("userId", "User not found in this tenant.");
      await SendErrorsAsync(400, ct);
      return;
    }

    visit.UserId = req.UserId;
    visit.PointOfSaleId = req.PointOfSaleId;
    visit.PlannedDate = DateOnly.Parse(req.PlannedDate);
    await db.SaveChangesAsync(ct);

    await SendOkAsync(new VisitDto(
      visit.Id, visit.UserId, user.Name, visit.PointOfSaleId, pdv.Name, pdv.Address,
      visit.PlannedDate.ToString("yyyy-MM-dd"), visit.Status.ToString(),
      visit.CheckInAt, visit.CheckOutAt, visit.PerfectStoreScore, visit.Notes, visit.ItineraryId,
      visit.CheckInGeoWarning, visit.CheckInDistanceMeters
    ), ct);
  }
}

public class CancelVisitEndpoint(AppDbContext db) : EndpointWithoutRequest
{
  public override void Configure()
  {
    Delete("/api/fieldex/visits/{id}");
    Claims("tenantId");
    Roles("Director", "Supervisor");
  }

  public override async Task HandleAsync(CancellationToken ct)
  {
    var tenantId = int.Parse(User.FindFirst("tenantId")!.Value);
    var id = Route<int>("id");

    var visit = await db.Visits.FirstOrDefaultAsync(v => v.Id == id && v.TenantId == tenantId, ct);
    if (visit is null) { await SendNotFoundAsync(ct); return; }
    if (visit.Status != VisitStatus.Scheduled)
    {
      AddError("visit", "Visit is not in Scheduled status.");
      await SendErrorsAsync(409, ct);
      return;
    }

    visit.Status = VisitStatus.Cancelled;
    await db.SaveChangesAsync(ct);
    await SendNoContentAsync(ct);
  }
}

public record PendingReviewVisitDto(
  int Id, int UserId, string UserName, int PointOfSaleId, string PdvName,
  string PlannedDate, string VisitStatus, int TasksAwaitingReview, int TasksTotal);

public class GetPendingReviewVisitsEndpoint(AppDbContext db) : EndpointWithoutRequest<List<PendingReviewVisitDto>>
{
  public override void Configure()
  {
    Get("/api/fieldex/visits/pending-review");
    Claims("tenantId");
    Roles("Director", "Supervisor");
  }

  public override async Task HandleAsync(CancellationToken ct)
  {
    var tenantId = int.Parse(User.FindFirst("tenantId")!.Value);

    var visits = await db.Visits
      .Include(v => v.User)
      .Include(v => v.PointOfSale)
      .Include(v => v.Tasks)
      .Where(v => v.TenantId == tenantId && v.Tasks.Any(t => t.Status == VisitTaskStatus.Completed))
      .OrderByDescending(v => v.PlannedDate)
      .ToListAsync(ct);

    var result = visits.Select(v => new PendingReviewVisitDto(
      v.Id, v.UserId, v.User?.Name ?? "", v.PointOfSaleId, v.PointOfSale?.Name ?? "",
      v.PlannedDate.ToString("yyyy-MM-dd"), v.Status.ToString(),
      v.Tasks.Count(t => t.Status == VisitTaskStatus.Completed),
      v.Tasks.Count
    )).ToList();

    await SendOkAsync(result, ct);
  }
}

public class CheckInEndpoint(AppDbContext db, IHubContext<FieldMonitorHub> hub) : Endpoint<CheckInRequest>
{
  public override void Configure() { Post("/api/fieldex/visits/{id}/checkin"); Claims("tenantId"); }
  public override async Task HandleAsync(CheckInRequest req, CancellationToken ct)
  {
    var tenantId = int.Parse(User.FindFirst("tenantId")!.Value);
    var userId = int.Parse(User.FindFirst(ClaimTypes.NameIdentifier)!.Value);
    var role = User.FindFirst(ClaimTypes.Role)?.Value;
    var id = Route<int>("id");
    var visit = await db.Visits
      .Include(v => v.User)
      .Include(v => v.PointOfSale)
      .FirstOrDefaultAsync(v => v.Id == id && v.TenantId == tenantId, ct);
    if (visit == null) { await SendNotFoundAsync(ct); return; }

    var isElevatedRole = role == nameof(UserRole.Director) || role == nameof(UserRole.Supervisor);
    if (!isElevatedRole && visit.UserId != userId) { await SendForbiddenAsync(ct); return; }

    if (visit.Status != VisitStatus.Scheduled)
    {
      AddError("status", "Visit cannot be checked in from its current status.");
      await SendErrorsAsync(409, ct); return;
    }

    // Geo-distance validation (only when PDV has coordinates)
    var pdv = visit.PointOfSale;
    if (pdv?.Latitude != null && pdv.Longitude != null)
    {
      var tenant = await db.Tenants.FindAsync([tenantId], ct);
      var maxDist = tenant?.Settings.MaxCheckInDistanceMeters ?? 200;
      var dist = GeoUtils.HaversineMeters(req.Latitude, req.Longitude, pdv.Latitude.Value, pdv.Longitude.Value);
      visit.CheckInDistanceMeters = dist;
      if (role == nameof(UserRole.Promoter) && dist > maxDist)
      {
        await SendStringAsync($"{{\"message\":\"Estás a {dist:F0}m del PDV. Máximo permitido: {maxDist}m.\"}}", 422, "application/json");
        return;
      }
      if (role != nameof(UserRole.Promoter) && dist > maxDist)
        visit.CheckInGeoWarning = true;
    }

    visit.Status = VisitStatus.InProgress;
    visit.CheckInAt = DateTimeOffset.UtcNow;
    visit.CheckInLatitude = req.Latitude;
    visit.CheckInLongitude = req.Longitude;

    // Auto-create mandatory arrival photo task (idempotent — skip if already created by a concurrent request)
    var hasSystemTask = await db.VisitTasks
      .AnyAsync(t => t.VisitId == visit.Id && t.IsSystemTask, ct);
    if (!hasSystemTask)
    {
      db.VisitTasks.Add(new VisitTask
      {
        VisitId = visit.Id,
        Type = VisitTaskType.Photo,
        Title = "Foto de llegada",
        Description = "Foto obligatoria al llegar al PDV",
        IsRequired = true,
        MinPhotos = 1,
        Order = -1,
        IsSystemTask = true,
        Status = VisitTaskStatus.Pending
      });
    }

    await db.SaveChangesAsync(ct);

    await hub.Clients.Group($"tenant-{tenantId}").SendAsync("VisitStatusChanged", new VisitStatusChangedEvent(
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
    var userId = int.Parse(User.FindFirst(ClaimTypes.NameIdentifier)!.Value);
    var role = User.FindFirst(ClaimTypes.Role)?.Value;
    var id = Route<int>("id");
    var visit = await db.Visits
      .Include(v => v.User)
      .Include(v => v.PointOfSale)
      .FirstOrDefaultAsync(v => v.Id == id && v.TenantId == tenantId, ct);
    if (visit == null) { await SendNotFoundAsync(ct); return; }

    var isElevatedRole = role == nameof(UserRole.Director) || role == nameof(UserRole.Supervisor);
    if (!isElevatedRole && visit.UserId != userId) { await SendForbiddenAsync(ct); return; }

    if (visit.Status != VisitStatus.InProgress)
    {
      AddError("status", "Visit is not in progress.");
      await SendErrorsAsync(400, ct); return;
    }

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

    await hub.Clients.Group($"tenant-{tenantId}").SendAsync("VisitStatusChanged", new VisitStatusChangedEvent(
      visit.Id, visit.UserId, visit.User?.Name ?? "",
      visit.PointOfSaleId, visit.PointOfSale?.Name ?? "",
      "Completed", req.Latitude, req.Longitude, DateTimeOffset.UtcNow
    ), ct);

    await SendNoContentAsync(ct);
  }
}
