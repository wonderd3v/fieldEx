namespace wonderd3v.Core.FieldExAggregate;

public enum GoalType { VisitCoverage, PerfectStore, ProductPresence, Sales }
public enum GoalPeriod { Daily, Weekly, Monthly }

public class Goal : EntityBase, IAggregateRoot
{
  public int TenantId { get; set; }
  public string Name { get; set; } = string.Empty;
  public GoalType Type { get; set; }
  public GoalPeriod Period { get; set; }
  public decimal TargetValue { get; set; }
  public decimal CurrentValue { get; set; }
  public int? UserId { get; set; }
  public DateOnly StartDate { get; set; }
  public DateOnly EndDate { get; set; }
  public bool IsActive { get; set; } = true;
  public DateTimeOffset CreatedAt { get; set; } = DateTimeOffset.UtcNow;

  public decimal ProgressPercent => TargetValue > 0 ? Math.Min(100, (CurrentValue / TargetValue) * 100) : 0;
}
