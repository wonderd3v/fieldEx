using wonderd3v.Core.FieldExAggregate;
using wonderd3v.Infrastructure.Data;

namespace wonderd3v.Web.FieldEx.Coverage;

public record CoverageRecord(
  int PdvId,
  string PdvName,
  string PdvCode,
  string Channel,
  string City,
  string? LastPromoterName,
  string? LastVisitDate,
  int? DaysSinceVisit,
  int? LastScore
);

public class CoverageEndpoint(AppDbContext db) : EndpointWithoutRequest<List<CoverageRecord>>
{
  public override void Configure() { Get("/api/fieldex/coverage"); Claims("tenantId"); }

  public override async Task HandleAsync(CancellationToken ct)
  {
    var tenantId = int.Parse(User.FindFirst("tenantId")!.Value);

    var pdvs = await db.PointsOfSale
      .Where(p => p.TenantId == tenantId)
      .ToListAsync(ct);

    var pdvIds = pdvs.Select(p => p.Id).ToList();

    // Get last completed visit per PDV (two-step: fetch then group in memory
    // because EF Core cannot translate OrderByDescending.First() inside GroupBy)
    var completedVisits = await db.Visits
      .Where(v => v.TenantId == tenantId
               && pdvIds.Contains(v.PointOfSaleId)
               && v.Status == VisitStatus.Completed
               && v.CheckInAt != null)
      .Select(v => new { v.PointOfSaleId, v.UserId, v.PerfectStoreScore, v.CheckInAt, v.CheckOutAt })
      .ToListAsync(ct);

    // Group: last visit per PDV for score + promoter derivation
    var lastVisitPerPdv = completedVisits
      .GroupBy(v => v.PointOfSaleId)
      .ToDictionary(
        g => g.Key,
        g => g.OrderByDescending(v => v.CheckInAt ?? DateTimeOffset.MinValue).First()
      );

    // Collect user IDs from last visits
    var userIds = lastVisitPerPdv.Values.Select(v => v.UserId).Distinct().ToList();
    var userNames = await db.FieldUsers
      .Where(u => userIds.Contains(u.Id))
      .ToDictionaryAsync(u => u.Id, u => u.Name, ct);

    var now = DateTimeOffset.UtcNow;

    var records = pdvs
      .Select(p =>
      {
        lastVisitPerPdv.TryGetValue(p.Id, out var lastVisit);
        var lastPromoterName = lastVisit != null ? userNames.GetValueOrDefault(lastVisit.UserId) : null;
        var lastCheckIn = lastVisit?.CheckInAt;
        return new CoverageRecord(
          p.Id,
          p.Name,
          p.Code ?? "",
          p.Channel ?? "",
          p.City ?? "",
          lastPromoterName,
          p.LastVisitAt.HasValue ? p.LastVisitAt.Value.ToString("yyyy-MM-dd") : null,
          p.LastVisitAt.HasValue ? (int)(now - p.LastVisitAt.Value).TotalDays : null,
          lastVisit?.PerfectStoreScore
        );
      })
      .OrderByDescending(r => r.DaysSinceVisit ?? int.MaxValue)
      .ToList();

    await SendOkAsync(records, ct);
  }
}
