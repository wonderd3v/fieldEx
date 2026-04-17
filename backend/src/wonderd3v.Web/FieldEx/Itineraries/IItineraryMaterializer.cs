using wonderd3v.Core.FieldExAggregate;

namespace wonderd3v.Web.FieldEx.Itineraries;

public interface IItineraryMaterializer
{
  Task MaterializeAsync(VisitItinerary itinerary, CancellationToken ct = default);
  Task MaterializeAllActiveAsync(CancellationToken ct = default);
  Task PurgeFutureScheduledAsync(int itineraryId, CancellationToken ct = default);
}
