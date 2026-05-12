using System.Security.Claims;
using wonderd3v.Core.FieldExAggregate;
using wonderd3v.Infrastructure.Data;

namespace wonderd3v.Web.FieldEx.Itineraries;

public record ItineraryDto(
  int Id, int UserId, string UserName, int PointOfSaleId, string PdvName,
  string Name, byte DaysOfWeekMask,
  string? TimeOfDay, string StartDate, string? EndDate, bool IsActive,
  List<string> Upcoming);

public record CreateItineraryRequest(
  int UserId, int PointOfSaleId, string Name,
  byte DaysOfWeekMask, string? TimeOfDay, string StartDate, string? EndDate,
  int[]? TaskTemplateIds);

public record UpdateItineraryRequest(
  int UserId, int PointOfSaleId, string Name,
  byte DaysOfWeekMask, string? TimeOfDay, string StartDate, string? EndDate,
  int[]? TaskTemplateIds);

public record PreviewItineraryRequest(
  byte DaysOfWeekMask, string StartDate, string? EndDate);

file static class ItineraryMapper
{
  internal static ItineraryDto ToDto(VisitItinerary i, string userName, string pdvName)
  {
    var today = FieldExTimeZone.Today();
    var upcoming = ItineraryDateCalculator
      .EnumerateDates(i.DaysOfWeekMask, i.StartDate, i.EndDate, today, today.AddDays(14))
      .Select(d => d.ToString("yyyy-MM-dd"))
      .ToList();

    return new ItineraryDto(
      i.Id, i.UserId, userName, i.PointOfSaleId, pdvName,
      i.Name, i.DaysOfWeekMask,
      i.TimeOfDay?.ToString("HH:mm"), i.StartDate.ToString("yyyy-MM-dd"),
      i.EndDate?.ToString("yyyy-MM-dd"), i.IsActive, upcoming);
  }
}

public class ListItinerariesEndpoint(AppDbContext db) : EndpointWithoutRequest<List<ItineraryDto>>
{
  public override void Configure() { Get("/api/fieldex/itineraries"); Claims("tenantId"); }

  public override async Task HandleAsync(CancellationToken ct)
  {
    var tenantId = int.Parse(User.FindFirst("tenantId")!.Value);
    var role = User.FindFirst(ClaimTypes.Role)?.Value;
    var userId = int.Parse(User.FindFirst(ClaimTypes.NameIdentifier)!.Value);

    var query = db.VisitItineraries
      .Include(i => i.User)
      .Include(i => i.PointOfSale)
      .Where(i => i.TenantId == tenantId);

    if (role == "Promoter") query = query.Where(i => i.UserId == userId);

    var itineraries = await query.OrderBy(i => i.Name).ToListAsync(ct);

    await SendOkAsync(itineraries.Select(i =>
      ItineraryMapper.ToDto(i, i.User?.Name ?? "", i.PointOfSale?.Name ?? "")).ToList(), ct);
  }
}

public class GetItineraryEndpoint(AppDbContext db) : EndpointWithoutRequest<ItineraryDto>
{
  public override void Configure() { Get("/api/fieldex/itineraries/{id}"); Claims("tenantId"); }

  public override async Task HandleAsync(CancellationToken ct)
  {
    var tenantId = int.Parse(User.FindFirst("tenantId")!.Value);
    var id = Route<int>("id");

    var i = await db.VisitItineraries
      .Include(x => x.User)
      .Include(x => x.PointOfSale)
      .FirstOrDefaultAsync(x => x.Id == id && x.TenantId == tenantId, ct);

    if (i is null) { await SendNotFoundAsync(ct); return; }

    await SendOkAsync(ItineraryMapper.ToDto(i, i.User?.Name ?? "", i.PointOfSale?.Name ?? ""), ct);
  }
}

public class CreateItineraryEndpoint(AppDbContext db, IItineraryMaterializer materializer)
  : Endpoint<CreateItineraryRequest, ItineraryDto>
{
  public override void Configure()
  {
    Post("/api/fieldex/itineraries");
    Claims("tenantId");
    Roles("Director", "Supervisor");
  }

  public override async Task HandleAsync(CreateItineraryRequest req, CancellationToken ct)
  {
    var tenantId = int.Parse(User.FindFirst("tenantId")!.Value);

    var user = await db.FieldUsers.FirstOrDefaultAsync(u => u.Id == req.UserId && u.TenantId == tenantId, ct);
    if (user is null) { AddError("userId", "User not found in this tenant."); await SendErrorsAsync(400, ct); return; }

    var pdv = await db.PointsOfSale.FirstOrDefaultAsync(p => p.Id == req.PointOfSaleId && p.TenantId == tenantId, ct);
    if (pdv is null) { AddError("pointOfSaleId", "Point of sale not found in this tenant."); await SendErrorsAsync(400, ct); return; }

    var itinerary = new VisitItinerary
    {
      TenantId = tenantId,
      UserId = req.UserId,
      PointOfSaleId = req.PointOfSaleId,
      Name = req.Name,
      DaysOfWeekMask = req.DaysOfWeekMask,
      TimeOfDay = req.TimeOfDay != null ? TimeOnly.Parse(req.TimeOfDay) : null,
      StartDate = DateOnly.Parse(req.StartDate),
      EndDate = req.EndDate != null ? DateOnly.Parse(req.EndDate) : null,
      IsActive = true
    };

    db.VisitItineraries.Add(itinerary);
    await db.SaveChangesAsync(ct);

    if (req.TaskTemplateIds != null && req.TaskTemplateIds.Length > 0)
    {
      var templates = await db.TaskTemplates
        .Where(t => t.TenantId == tenantId && t.IsActive && req.TaskTemplateIds.Contains(t.Id))
        .ToListAsync(ct);
      foreach (var tmpl in templates.OrderBy(t => t.Order))
      {
        db.ItineraryTasks.Add(new ItineraryTask
        {
          ItineraryId = itinerary.Id,
          TemplateId = tmpl.Id,
          Order = tmpl.Order,
          Type = tmpl.Type,
          Title = tmpl.Title,
          Description = tmpl.Description,
          IsRequired = tmpl.IsRequired,
          MinPhotos = tmpl.MinPhotos,
          NumericUnit = tmpl.NumericUnit,
        });
      }
      await db.SaveChangesAsync(ct);
    }

    await materializer.MaterializeAsync(itinerary, ct);

    await SendAsync(ItineraryMapper.ToDto(itinerary, user.Name, pdv.Name), 201, ct);
  }
}

public class UpdateItineraryEndpoint(AppDbContext db, IItineraryMaterializer materializer)
  : Endpoint<UpdateItineraryRequest, ItineraryDto>
{
  public override void Configure()
  {
    Put("/api/fieldex/itineraries/{id}");
    Claims("tenantId");
    Roles("Director", "Supervisor");
  }

  public override async Task HandleAsync(UpdateItineraryRequest req, CancellationToken ct)
  {
    var tenantId = int.Parse(User.FindFirst("tenantId")!.Value);
    var id = Route<int>("id");

    var itinerary = await db.VisitItineraries.FirstOrDefaultAsync(i => i.Id == id && i.TenantId == tenantId, ct);
    if (itinerary is null) { await SendNotFoundAsync(ct); return; }

    var user = await db.FieldUsers.FirstOrDefaultAsync(u => u.Id == req.UserId && u.TenantId == tenantId, ct);
    if (user is null) { AddError("userId", "User not found in this tenant."); await SendErrorsAsync(400, ct); return; }

    var pdv = await db.PointsOfSale.FirstOrDefaultAsync(p => p.Id == req.PointOfSaleId && p.TenantId == tenantId, ct);
    if (pdv is null) { AddError("pointOfSaleId", "Point of sale not found in this tenant."); await SendErrorsAsync(400, ct); return; }

    await materializer.PurgeFutureScheduledAsync(id, ct);

    itinerary.UserId = req.UserId;
    itinerary.PointOfSaleId = req.PointOfSaleId;
    itinerary.Name = req.Name;
    itinerary.DaysOfWeekMask = req.DaysOfWeekMask;
    itinerary.TimeOfDay = req.TimeOfDay != null ? TimeOnly.Parse(req.TimeOfDay) : null;
    itinerary.StartDate = DateOnly.Parse(req.StartDate);
    itinerary.EndDate = req.EndDate != null ? DateOnly.Parse(req.EndDate) : null;
    itinerary.UpdatedAt = DateTimeOffset.UtcNow;

    if (req.TaskTemplateIds != null)
    {
      var existing = await db.ItineraryTasks.Where(t => t.ItineraryId == id).ToListAsync(ct);

      // Remove rows whose TemplateId is known and not in the new list.
      // Legacy rows (TemplateId == null) are left untouched.
      var requestedIds = req.TaskTemplateIds.ToHashSet();
      var toRemove = existing.Where(t => t.TemplateId != null && !requestedIds.Contains(t.TemplateId.Value)).ToList();
      db.ItineraryTasks.RemoveRange(toRemove);

      // existingTemplateIds includes IDs that are pending removal, but toRemove ∩ requestedIds = ∅
      // so a TemplateId cannot appear in both sets — no phantom re-insert risk.
      var existingTemplateIds = existing.Where(t => t.TemplateId != null).Select(t => t.TemplateId!.Value).ToHashSet();
      var missingIds = requestedIds.Except(existingTemplateIds).ToArray();
      if (missingIds.Length > 0)
      {
        var templates = await db.TaskTemplates
          .Where(t => t.TenantId == tenantId && t.IsActive && missingIds.Contains(t.Id))
          .ToListAsync(ct);
        foreach (var tmpl in templates.OrderBy(t => t.Order))
        {
          db.ItineraryTasks.Add(new ItineraryTask
          {
            ItineraryId = id,
            TemplateId = tmpl.Id,
            Order = tmpl.Order,
            Type = tmpl.Type,
            Title = tmpl.Title,
            Description = tmpl.Description,
            IsRequired = tmpl.IsRequired,
            MinPhotos = tmpl.MinPhotos,
            NumericUnit = tmpl.NumericUnit,
          });
        }
      }
    }

    await db.SaveChangesAsync(ct);

    await materializer.MaterializeAsync(itinerary, ct);

    await SendOkAsync(ItineraryMapper.ToDto(itinerary, user.Name, pdv.Name), ct);
  }
}

public class DeactivateItineraryEndpoint(AppDbContext db, IItineraryMaterializer materializer)
  : EndpointWithoutRequest
{
  public override void Configure()
  {
    Delete("/api/fieldex/itineraries/{id}");
    Claims("tenantId");
    Roles("Director", "Supervisor");
  }

  public override async Task HandleAsync(CancellationToken ct)
  {
    var tenantId = int.Parse(User.FindFirst("tenantId")!.Value);
    var id = Route<int>("id");

    var itinerary = await db.VisitItineraries.FirstOrDefaultAsync(i => i.Id == id && i.TenantId == tenantId, ct);
    if (itinerary is null) { await SendNotFoundAsync(ct); return; }

    await materializer.PurgeFutureScheduledAsync(id, ct);

    itinerary.IsActive = false;
    itinerary.UpdatedAt = DateTimeOffset.UtcNow;
    await db.SaveChangesAsync(ct);

    await SendNoContentAsync(ct);
  }
}

public class ReactivateItineraryEndpoint(AppDbContext db, IItineraryMaterializer materializer)
  : EndpointWithoutRequest<ItineraryDto>
{
  public override void Configure()
  {
    Post("/api/fieldex/itineraries/{id}/reactivate");
    Claims("tenantId");
    Roles("Director", "Supervisor");
  }

  public override async Task HandleAsync(CancellationToken ct)
  {
    var tenantId = int.Parse(User.FindFirst("tenantId")!.Value);
    var id = Route<int>("id");

    var i = await db.VisitItineraries
      .Include(x => x.User).Include(x => x.PointOfSale)
      .FirstOrDefaultAsync(x => x.Id == id && x.TenantId == tenantId, ct);
    if (i is null) { await SendNotFoundAsync(ct); return; }

    i.IsActive = true;
    i.UpdatedAt = DateTimeOffset.UtcNow;
    await db.SaveChangesAsync(ct);

    await materializer.MaterializeAsync(i, ct);

    await SendOkAsync(ItineraryMapper.ToDto(i, i.User?.Name ?? "", i.PointOfSale?.Name ?? ""), ct);
  }
}

public class PreviewItineraryEndpoint : Endpoint<PreviewItineraryRequest, List<string>>
{
  public override void Configure()
  {
    Post("/api/fieldex/itineraries/preview");
    Claims("tenantId");
    Roles("Director", "Supervisor");
  }

  public override async Task HandleAsync(PreviewItineraryRequest req, CancellationToken ct)
  {
    var startDate = DateOnly.Parse(req.StartDate);
    var endDate = req.EndDate != null ? DateOnly.Parse(req.EndDate) : (DateOnly?)null;
    var today = FieldExTimeZone.Today();

    var dates = ItineraryDateCalculator
      .EnumerateDates(req.DaysOfWeekMask, startDate, endDate, today, today.AddDays(14))
      .Select(d => d.ToString("yyyy-MM-dd"))
      .ToList();

    await SendOkAsync(dates, ct);
  }
}
