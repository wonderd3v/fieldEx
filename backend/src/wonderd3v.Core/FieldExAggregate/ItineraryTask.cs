namespace wonderd3v.Core.FieldExAggregate;

public class ItineraryTask : EntityBase
{
  public int ItineraryId { get; set; }
  public VisitItinerary? Itinerary { get; set; }
  public int? TemplateId { get; set; }
  public int Order { get; set; }
  public VisitTaskType Type { get; set; }
  public string Title { get; set; } = string.Empty;
  public string? Description { get; set; }
  public bool IsRequired { get; set; } = true;
  public int? MinPhotos { get; set; }
  public string? NumericUnit { get; set; }
}
