namespace wonderd3v.Core.FieldExAggregate;

public class TaskTemplate : EntityBase
{
  public int TenantId { get; set; }
  public int Order { get; set; }
  public VisitTaskType Type { get; set; }
  public string Title { get; set; } = string.Empty;
  public string? Description { get; set; }
  public bool IsRequired { get; set; }
  public int? MinPhotos { get; set; }
  public string? NumericUnit { get; set; }
  public bool IsActive { get; set; } = true;
}
