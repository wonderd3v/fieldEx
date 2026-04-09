namespace wonderd3v.Core.FieldExAggregate;

public enum QuestionType { Text, Number, YesNo, MultipleChoice, Photo, Rating, Price }

public class Survey : EntityBase, IAggregateRoot
{
  public int TenantId { get; set; }
  public string Name { get; set; } = string.Empty;
  public string? Description { get; set; }
  public bool IsActive { get; set; } = true;
  public bool RequiresPhoto { get; set; } = false;
  public DateTimeOffset CreatedAt { get; set; } = DateTimeOffset.UtcNow;

  private readonly List<SurveyQuestion> _questions = [];
  public IReadOnlyCollection<SurveyQuestion> Questions => _questions.AsReadOnly();

  public void AddQuestion(SurveyQuestion question) => _questions.Add(question);
}

public class SurveyQuestion : EntityBase
{
  public int SurveyId { get; set; }
  public string Text { get; set; } = string.Empty;
  public QuestionType Type { get; set; } = QuestionType.Text;
  public bool IsRequired { get; set; } = true;
  public int Order { get; set; }
  public string? Options { get; set; } // JSON for MultipleChoice
  public Survey? Survey { get; set; }
}
