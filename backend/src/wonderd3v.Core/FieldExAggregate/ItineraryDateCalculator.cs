namespace wonderd3v.Core.FieldExAggregate;

public static class ItineraryDateCalculator
{
  /// <summary>
  /// Returns every date in [max(startDate, windowStart), min(endDate, windowEnd)]
  /// whose day-of-week bit is set in <paramref name="mask"/>.
  /// </summary>
  public static IEnumerable<DateOnly> EnumerateDates(
    byte mask, DateOnly startDate, DateOnly? endDate, DateOnly windowStart, DateOnly windowEnd)
  {
    var from = startDate > windowStart ? startDate : windowStart;
    var to = endDate.HasValue && endDate.Value < windowEnd ? endDate.Value : windowEnd;

    for (var d = from; d <= to; d = d.AddDays(1))
    {
      if ((mask & BitForDay(d.DayOfWeek)) != 0)
        yield return d;
    }
  }

  public static byte BitForDay(DayOfWeek day) =>
    day == DayOfWeek.Sunday ? (byte)64 : (byte)(1 << ((int)day - 1));
}
