using System.Security.Claims;
using wonderd3v.Core.FieldExAggregate;
using wonderd3v.Infrastructure.Data;

namespace wonderd3v.Web.FieldEx.Dashboard;

public record DashboardStats(
  int TotalPdvs,
  int VisitsToday,
  int VisitsCompleted,
  int VisitsPending,
  int VisitsInProgress,
  int VisitsMissed,
  int FieldTeamTotal,
  int FieldTeamOnline,
  int FieldTeamOffline,
  double VisitCompletionRate,
  double AvgPerfectStoreScore,
  List<DailyVisitStat> WeeklyTrend,
  List<GoalStat> Goals
);

public record DailyVisitStat(string Day, int Completed, int Missed, int Pending);
public record GoalStat(string Name, double Target, double Current, double Progress, string Type);

public class DashboardEndpoint(AppDbContext db) : EndpointWithoutRequest<DashboardStats>
{
  public override void Configure()
  {
    Get("/api/fieldex/dashboard");
    Claims("tenantId");
  }

  public override async Task HandleAsync(CancellationToken ct)
  {
    var tenantId = int.Parse(User.FindFirst("tenantId")!.Value);
    var today = DateOnly.FromDateTime(DateTime.Today);

    var todayVisits = await db.Visits
      .Where(v => v.TenantId == tenantId && v.PlannedDate == today)
      .ToListAsync(ct);

    var completed = todayVisits.Count(v => v.Status == VisitStatus.Completed);
    var pending = todayVisits.Count(v => v.Status == VisitStatus.Scheduled);
    var inProgress = todayVisits.Count(v => v.Status == VisitStatus.InProgress);
    var missed = todayVisits.Count(v => v.Status == VisitStatus.Missed || v.Status == VisitStatus.Justified);
    var total = todayVisits.Count;

    var teamStats = await db.FieldUsers
      .Where(u => u.TenantId == tenantId && u.Role == UserRole.Promoter && u.Status == UserStatus.Active)
      .GroupBy(_ => true)
      .Select(g => new { Total = g.Count(), Online = g.Count(u => u.IsOnline) })
      .FirstOrDefaultAsync(ct) ?? new { Total = 0, Online = 0 };

    var pdvCount = await db.PointsOfSale.CountAsync(p => p.TenantId == tenantId && p.Status == PdvStatus.Active, ct);

    var completedScores = todayVisits.Where(v => v.Status == VisitStatus.Completed && v.PerfectStoreScore.HasValue).ToList();
    var avgScore = completedScores.Any() ? completedScores.Average(v => v.PerfectStoreScore!.Value) : 0;

    // Weekly trend (last 7 days)
    var weekStart = today.AddDays(-6);
    var weekVisits = await db.Visits
      .Where(v => v.TenantId == tenantId && v.PlannedDate >= weekStart && v.PlannedDate <= today)
      .ToListAsync(ct);

    var trend = Enumerable.Range(0, 7).Select(i =>
    {
      var day = weekStart.AddDays(i);
      var dayVisits = weekVisits.Where(v => v.PlannedDate == day).ToList();
      return new DailyVisitStat(
        day.DayOfWeek.ToString()[..3],
        dayVisits.Count(v => v.Status == VisitStatus.Completed),
        dayVisits.Count(v => v.Status == VisitStatus.Missed || v.Status == VisitStatus.Justified),
        dayVisits.Count(v => v.Status == VisitStatus.Scheduled)
      );
    }).ToList();

    var goals = await db.Goals
      .Where(g => g.TenantId == tenantId && g.IsActive)
      .Select(g => new GoalStat(g.Name, (double)g.TargetValue, (double)g.CurrentValue, (double)g.ProgressPercent, g.Type.ToString()))
      .ToListAsync(ct);

    var rate = total > 0 ? (double)(completed + inProgress) / total * 100 : 0;

    await SendOkAsync(new DashboardStats(
      pdvCount, total, completed, pending, inProgress, missed,
      teamStats.Total, teamStats.Online, teamStats.Total - teamStats.Online,
      Math.Round(rate, 1), Math.Round(avgScore, 1),
      trend, goals
    ), ct);
  }
}
