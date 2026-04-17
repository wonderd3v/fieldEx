namespace wonderd3v.Core.FieldExAggregate;

public class TaskPhoto : EntityBase
{
  public int VisitTaskId { get; set; }
  public VisitTask? VisitTask { get; set; }
  public string FilePath { get; set; } = string.Empty;
  public string? ThumbnailPath { get; set; }
  public DateTimeOffset UploadedAt { get; set; } = DateTimeOffset.UtcNow;
  public int UploadedById { get; set; }
  public User? UploadedBy { get; set; }
}
