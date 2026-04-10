using wonderd3v.Core.FieldExAggregate;
using wonderd3v.Infrastructure.Data;

namespace wonderd3v.Web.FieldEx.Coverage;

public record CoverageRecord(
  int PdvId,
  string PdvName,
  string PdvCode,
  string Channel,
  string City,
  string? AssignedUserName,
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

    // Get last score per PDV from completed visits (two-step: fetch then group in memory
    // because EF Core cannot translate OrderByDescending.First() inside GroupBy — fetch then group in memory)
    var completedVisitsWithScore = await db.Visits
      .Where(v => v.TenantId == tenantId
               && pdvIds.Contains(v.PointOfSaleId)
               && v.Status == VisitStatus.Completed
               && v.PerfectStoreScore != null)
      .Select(v => new { v.PointOfSaleId, v.PerfectStoreScore, v.CheckOutAt })
      .ToListAsync(ct);

    var lastScores = completedVisitsWithScore
      .GroupBy(v => v.PointOfSaleId)
      .ToDictionary(
        g => g.Key,
        g => g.OrderByDescending(v => v.CheckOutAt ?? DateTimeOffset.MinValue).First().PerfectStoreScore
      );

    // Get assigned user names
    var userIds = pdvs
      .Where(p => p.AssignedUserId.HasValue)
      .Select(p => p.AssignedUserId!.Value)
      .Distinct()
      .ToList();

    var userNames = await db.FieldUsers
      .Where(u => userIds.Contains(u.Id))
      .ToDictionaryAsync(u => u.Id, u => u.Name, ct);

    var now = DateTimeOffset.UtcNow;

    var records = pdvs
      .Select(p => new CoverageRecord(
        p.Id,
        p.Name,
        p.Code ?? "",
        p.Channel ?? "",
        p.City ?? "",
        p.AssignedUserId.HasValue ? userNames.GetValueOrDefault(p.AssignedUserId.Value) : null,
        p.LastVisitAt.HasValue ? p.LastVisitAt.Value.ToString("yyyy-MM-dd") : null,
        p.LastVisitAt.HasValue ? (int)(now - p.LastVisitAt.Value).TotalDays : null,
        lastScores.GetValueOrDefault(p.Id)
      ))
      .OrderByDescending(r => r.DaysSinceVisit ?? int.MaxValue)
      .ToList();

    await SendOkAsync(records, ct);
  }
}
