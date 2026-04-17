namespace wonderd3v.Core.FieldExAggregate;

/// <summary>
/// Day-of-week bitmask constants: Mon=1, Tue=2, Wed=4, Thu=8, Fri=16, Sat=32, Sun=64.
/// </summary>
public static class DayMask
{
  public const byte Mon = 1;
  public const byte Tue = 2;
  public const byte Wed = 4;
  public const byte Thu = 8;
  public const byte Fri = 16;
  public const byte Sat = 32;
  public const byte Sun = 64;
  public const byte Weekdays = Mon | Tue | Wed | Thu | Fri;
  public const byte All = Weekdays | Sat | Sun;
}

public class VisitItinerary : EntityBase, IAggregateRoot
{
  public int TenantId { get; set; }
  public int UserId { get; set; }
  public int PointOfSaleId { get; set; }
  public int? SurveyId { get; set; }
  public string Name { get; set; } = string.Empty;

  /// <summary>Mon=1, Tue=2, Wed=4, Thu=8, Fri=16, Sat=32, Sun=64 — bitwise OR to combine.</summary>
  public byte DaysOfWeekMask { get; set; }
  public TimeOnly? TimeOfDay { get; set; }
  public DateOnly StartDate { get; set; }
  public DateOnly? EndDate { get; set; }
  public bool IsActive { get; set; } = true;
  public DateTimeOffset CreatedAt { get; set; } = DateTimeOffset.UtcNow;
  public DateTimeOffset? UpdatedAt { get; set; }

  public User? User { get; set; }
  public PointOfSale? PointOfSale { get; set; }
  public Survey? Survey { get; set; }
  public List<ItineraryTask> Tasks { get; private set; } = [];
}
