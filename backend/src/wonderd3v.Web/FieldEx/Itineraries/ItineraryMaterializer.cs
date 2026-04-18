using wonderd3v.Core.FieldExAggregate;
using wonderd3v.Infrastructure.Data;
using wonderd3v.Infrastructure.Storage;

namespace wonderd3v.Web.FieldEx.Itineraries;

public class ItineraryMaterializer(AppDbContext db, IPhotoStorage photoStorage) : IItineraryMaterializer
{
  private const int WindowDays = 14;

  public async Task MaterializeAsync(VisitItinerary itinerary, CancellationToken ct = default)
  {
    var today = FieldExTimeZone.Today();
    var windowEnd = today.AddDays(WindowDays);

    var templates = await db.ItineraryTasks
      .Where(t => t.ItineraryId == itinerary.Id)
      .OrderBy(t => t.Order)
      .ToListAsync(ct);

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
      {
        var visit = new Visit
        {
          TenantId = itinerary.TenantId,
          UserId = itinerary.UserId,
          PointOfSaleId = itinerary.PointOfSaleId,
          SurveyId = itinerary.SurveyId,
          PlannedDate = date,
          Status = VisitStatus.Scheduled,
          ItineraryId = itinerary.Id
        };
        db.Visits.Add(visit);
        await db.SaveChangesAsync(ct); // flush to get visit.Id

        foreach (var t in templates)
          db.VisitTasks.Add(new VisitTask
          {
            VisitId = visit.Id,
            SourceTaskId = t.Id,
            Order = t.Order,
            Type = t.Type,
            Title = t.Title,
            Description = t.Description,
            IsRequired = t.IsRequired,
            MinPhotos = t.MinPhotos,
            NumericUnit = t.NumericUnit,
            Status = VisitTaskStatus.Pending
          });

        await db.SaveChangesAsync(ct);
      }
    }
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
      .Include(v => v.Tasks)
      .ThenInclude(t => t.Photos)
      .Where(v => v.ItineraryId == itineraryId &&
                  v.Status == VisitStatus.Scheduled &&
                  v.PlannedDate >= today)
      .ToListAsync(ct);

    // Delete photo files before removing DB rows
    foreach (var visit in toDelete)
      foreach (var task in visit.Tasks)
        foreach (var photo in task.Photos)
          await photoStorage.DeleteAsync(photo.FilePath, ct);

    db.Visits.RemoveRange(toDelete);
    await db.SaveChangesAsync(ct);
  }
}
