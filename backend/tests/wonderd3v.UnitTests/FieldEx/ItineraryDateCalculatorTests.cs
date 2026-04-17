using wonderd3v.Core.FieldExAggregate;

namespace wonderd3v.UnitTests.FieldEx;

public class ItineraryDateCalculatorTests
{
  private static readonly DateOnly Epoch = new(2026, 4, 7); // Tuesday

  [Fact]
  public void AllWeekMask_Returns14DatesOver14Days()
  {
    var dates = ItineraryDateCalculator
      .EnumerateDates(DayMask.All, Epoch, null, Epoch, Epoch.AddDays(13))
      .ToList();

    dates.Count.ShouldBe(14);
  }

  [Fact]
  public void SingleDayMask_Monday_ReturnsCorrectDates()
  {
    // Epoch = Tuesday Apr 7 2026. Next Monday = Apr 13, then Apr 20.
    var dates = ItineraryDateCalculator
      .EnumerateDates(DayMask.Mon, Epoch, null, Epoch, Epoch.AddDays(13))
      .ToList();

    dates.Count.ShouldBe(2);
    dates.ShouldAllBe(d => d.DayOfWeek == DayOfWeek.Monday);
  }

  [Fact]
  public void EndDate_TruncatesOutput()
  {
    var endDate = Epoch.AddDays(6); // one week window capped after 6 days
    var dates = ItineraryDateCalculator
      .EnumerateDates(DayMask.All, Epoch, endDate, Epoch, Epoch.AddDays(13))
      .ToList();

    dates.Count.ShouldBe(7); // Epoch through Epoch+6 inclusive
    dates.ShouldAllBe(d => d <= endDate);
  }

  [Fact]
  public void StartDate_ExcludesDatesBeforeIt()
  {
    var startDate = Epoch.AddDays(7); // start one week out
    var dates = ItineraryDateCalculator
      .EnumerateDates(DayMask.All, startDate, null, Epoch, Epoch.AddDays(13))
      .ToList();

    dates.Count.ShouldBe(7); // only the second week
    dates.ShouldAllBe(d => d >= startDate);
  }

  [Fact]
  public void WindowBeforeStartDate_ReturnsEmpty()
  {
    var startDate = Epoch.AddDays(20);
    var dates = ItineraryDateCalculator
      .EnumerateDates(DayMask.All, startDate, null, Epoch, Epoch.AddDays(13))
      .ToList();

    dates.ShouldBeEmpty();
  }

  [Fact]
  public void WeekdaysMask_ExcludesWeekend()
  {
    var dates = ItineraryDateCalculator
      .EnumerateDates(DayMask.Weekdays, Epoch, null, Epoch, Epoch.AddDays(13))
      .ToList();

    dates.ShouldAllBe(d => d.DayOfWeek != DayOfWeek.Saturday && d.DayOfWeek != DayOfWeek.Sunday);
    dates.Count.ShouldBe(10); // 10 weekdays in 14 days
  }

  [Fact]
  public void BitForDay_CorrectMapping()
  {
    ItineraryDateCalculator.BitForDay(DayOfWeek.Monday).ShouldBe(DayMask.Mon);
    ItineraryDateCalculator.BitForDay(DayOfWeek.Tuesday).ShouldBe(DayMask.Tue);
    ItineraryDateCalculator.BitForDay(DayOfWeek.Wednesday).ShouldBe(DayMask.Wed);
    ItineraryDateCalculator.BitForDay(DayOfWeek.Thursday).ShouldBe(DayMask.Thu);
    ItineraryDateCalculator.BitForDay(DayOfWeek.Friday).ShouldBe(DayMask.Fri);
    ItineraryDateCalculator.BitForDay(DayOfWeek.Saturday).ShouldBe(DayMask.Sat);
    ItineraryDateCalculator.BitForDay(DayOfWeek.Sunday).ShouldBe(DayMask.Sun);
  }
}
