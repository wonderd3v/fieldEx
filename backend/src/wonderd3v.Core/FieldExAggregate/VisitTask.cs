namespace wonderd3v.Core.FieldExAggregate;

public class VisitTask : EntityBase
{
  public int VisitId { get; set; }
  public Visit? Visit { get; set; }
  public int? SourceTaskId { get; set; }
  public ItineraryTask? SourceTask { get; set; }

  public bool IsSystemTask { get; set; } = false;

  // Frozen snapshot of template fields at materialization time
  public int Order { get; set; }
  public VisitTaskType Type { get; set; }
  public string Title { get; set; } = string.Empty;
  public string? Description { get; set; }
  public bool IsRequired { get; set; } = true;
  public int? MinPhotos { get; set; }
  public string? NumericUnit { get; set; }

  public VisitTaskStatus Status { get; set; } = VisitTaskStatus.Pending;
  public decimal? CompletedNumericValue { get; set; }
  public string? CompletedTextValue { get; set; }
  public bool? CompletedBool { get; set; }
  public DateTimeOffset? CompletedAt { get; set; }

  public int? ReviewedById { get; set; }
  public User? ReviewedBy { get; set; }
  public DateTimeOffset? ReviewedAt { get; set; }
  public string? ReviewComment { get; set; }

  public List<TaskPhoto> Photos { get; private set; } = [];
}
