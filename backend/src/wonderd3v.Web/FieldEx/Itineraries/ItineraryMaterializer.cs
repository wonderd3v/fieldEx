using wonderd3v.Core.FieldExAggregate;
using wonderd3v.Infrastructure.Data;

namespace wonderd3v.Web.FieldEx.Itineraries;

public class ItineraryMaterializer(AppDbContext db) : IItineraryMaterializer
{
  private const int WindowDays = 14;

  public async Task MaterializeAsync(VisitItinerary itinerary, CancellationToken ct = default)
  {
    var today = FieldExTimeZone.Today();
    var windowEnd = today.AddDays(WindowDays);

    var dates = ItineraryDateCalculator.EnumerateDates(
      itinerary.DaysOfWeekMask, itinerary.StartDate, itinerary.EndDate, today, windowEnd);

    foreach (var date in dates)
    {
      var exists = await db.Visits.AnyAsync(
        v => v.TenantId == itinerary.TenantId &&
             v.UserId == itinerary.UserId &&
             v.PointOfSaleId == itinerary.PointOfSaleId &&
             v.PlannedDate == date, ct);

      if (!exists)
        db.Visits.Add(new Visit
        {
          TenantId = itinerary.TenantId,
          UserId = itinerary.UserId,
          PointOfSaleId = itinerary.PointOfSaleId,
          SurveyId = itinerary.SurveyId,
          PlannedDate = date,
          Status = VisitStatus.Scheduled,
          ItineraryId = itinerary.Id
        });
    }

    await db.SaveChangesAsync(ct);
  }

  public async Task MaterializeAllActiveAsync(CancellationToken ct = default)
  {
    var itineraries = await db.VisitItineraries
      .Where(i => i.IsActive)
      .ToListAsync(ct);

    foreach (var itinerary in itineraries)
      await MaterializeAsync(itinerary, ct);
  }

  public async Task PurgeFutureScheduledAsync(int itineraryId, CancellationToken ct = default)
  {
    var today = FieldExTimeZone.Today();
    var toDelete = await db.Visits
      .Where(v => v.ItineraryId == itineraryId &&
                  v.Status == VisitStatus.Scheduled &&
                  v.PlannedDate >= today)
      .ToListAsync(ct);

    db.Visits.RemoveRange(toDelete);
    await db.SaveChangesAsync(ct);
  }
}
