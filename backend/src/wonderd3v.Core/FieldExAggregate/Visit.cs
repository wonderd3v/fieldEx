namespace wonderd3v.Core.FieldExAggregate;

public enum VisitStatus { Scheduled, InProgress, Completed, Justified, Missed, Cancelled }

public class Visit : EntityBase, IAggregateRoot
{
  public int TenantId { get; set; }
  public int UserId { get; set; }
  public int PointOfSaleId { get; set; }
  public int? SurveyId { get; set; }
  public DateOnly PlannedDate { get; set; }
  public VisitStatus Status { get; set; } = VisitStatus.Scheduled;

  public DateTimeOffset? CheckInAt { get; set; }
  public double? CheckInLatitude { get; set; }
  public double? CheckInLongitude { get; set; }
  public bool? CheckInGeoWarning { get; set; }
  public double? CheckInDistanceMeters { get; set; }

  public DateTimeOffset? CheckOutAt { get; set; }
  public double? CheckOutLatitude { get; set; }
  public double? CheckOutLongitude { get; set; }

  public string? Notes { get; set; }
  public string? JustificationReason { get; set; }
  public int? PerfectStoreScore { get; set; } // 0-100

  public int? ItineraryId { get; set; }
  public DateTimeOffset CreatedAt { get; set; } = DateTimeOffset.UtcNow;

  public User? User { get; set; }
  public PointOfSale? PointOfSale { get; set; }
  public VisitItinerary? Itinerary { get; set; }
  public List<VisitTask> Tasks { get; private set; } = [];

  private readonly List<SurveyResponse> _responses = [];
  public IReadOnlyCollection<SurveyResponse> Responses => _responses.AsReadOnly();
  public void AddResponse(SurveyResponse response) => _responses.Add(response);
}

public class SurveyResponse : EntityBase
{
  public int VisitId { get; set; }
  public int QuestionId { get; set; }
  public string? TextValue { get; set; }
  public decimal? NumericValue { get; set; }
  public bool? BoolValue { get; set; }
  public string? PhotoUrl { get; set; }
  public DateTimeOffset AnsweredAt { get; set; } = DateTimeOffset.UtcNow;
}
