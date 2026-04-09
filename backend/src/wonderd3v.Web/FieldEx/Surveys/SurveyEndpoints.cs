using System.Security.Claims;
using wonderd3v.Core.FieldExAggregate;
using wonderd3v.Infrastructure.Data;

namespace wonderd3v.Web.FieldEx.Surveys;

public record SurveyDto(int Id, string Name, string? Description, bool IsActive, bool RequiresPhoto, List<QuestionDto> Questions);
public record QuestionDto(int Id, string Text, string Type, bool IsRequired, int Order, string? Options);

public class ListSurveysEndpoint(AppDbContext db) : EndpointWithoutRequest<List<SurveyDto>>
{
  public override void Configure() { Get("/api/fieldex/surveys"); Claims("tenantId"); }
  public override async Task HandleAsync(CancellationToken ct)
  {
    var tenantId = int.Parse(User.FindFirst("tenantId")!.Value);
    var surveys = await db.Surveys.Include(s => s.Questions)
      .Where(s => s.TenantId == tenantId && s.IsActive)
      .OrderBy(s => s.Name)
      .ToListAsync(ct);

    var result = surveys.Select(s => new SurveyDto(s.Id, s.Name, s.Description, s.IsActive, s.RequiresPhoto,
      s.Questions.OrderBy(q => q.Order).Select(q => new QuestionDto(q.Id, q.Text, q.Type.ToString(), q.IsRequired, q.Order, q.Options)).ToList()
    )).ToList();
    await SendOkAsync(result, ct);
  }
}
