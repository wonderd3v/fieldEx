using FastEndpoints;
using FluentValidation;
using wonderd3v.Core.FieldExAggregate;
using wonderd3v.Infrastructure.Data;

namespace wonderd3v.Web.FieldEx.Tasks;

// ── DTOs ────────────────────────────────────────────────────────────────────

public record TaskTemplateDto(
  int Id, int TenantId, int Order, string Type, string Title,
  string? Description, bool IsRequired, int? MinPhotos, string? NumericUnit, bool IsActive);

public record CreateTaskTemplateRequest(
  int Order, string Type, string Title, string? Description,
  bool IsRequired, int? MinPhotos, string? NumericUnit);

public record UpdateTaskTemplateRequest(
  int Order, string Type, string Title, string? Description,
  bool IsRequired, int? MinPhotos, string? NumericUnit);

// ── Validators ───────────────────────────────────────────────────────────────

public class CreateTaskTemplateValidator : Validator<CreateTaskTemplateRequest>
{
  public CreateTaskTemplateValidator()
  {
    RuleFor(x => x.Title)
      .NotNull().WithMessage("Title is required.")
      .NotEmpty().WithMessage("Title must not be empty.");

    RuleFor(x => x.Order)
      .GreaterThanOrEqualTo(0).WithMessage("Order must be >= 0.");

    RuleFor(x => x.MinPhotos)
      .GreaterThanOrEqualTo(0).WithMessage("MinPhotos must be >= 0.")
      .When(x => x.MinPhotos.HasValue);
  }
}

public class UpdateTaskTemplateValidator : Validator<UpdateTaskTemplateRequest>
{
  public UpdateTaskTemplateValidator()
  {
    RuleFor(x => x.Title)
      .NotNull().WithMessage("Title is required.")
      .NotEmpty().WithMessage("Title must not be empty.");

    RuleFor(x => x.Order)
      .GreaterThanOrEqualTo(0).WithMessage("Order must be >= 0.");

    RuleFor(x => x.MinPhotos)
      .GreaterThanOrEqualTo(0).WithMessage("MinPhotos must be >= 0.")
      .When(x => x.MinPhotos.HasValue);
  }
}

// ── Helpers ──────────────────────────────────────────────────────────────────

file static class TaskTemplateMapper
{
  internal static TaskTemplateDto ToDto(TaskTemplate t) =>
    new(t.Id, t.TenantId, t.Order, t.Type.ToString(), t.Title,
        t.Description, t.IsRequired, t.MinPhotos, t.NumericUnit, t.IsActive);
}

// ── Endpoints ────────────────────────────────────────────────────────────────

public class ListTaskTemplatesEndpoint(AppDbContext db) : EndpointWithoutRequest<List<TaskTemplateDto>>
{
  public override void Configure()
  {
    Get("/api/fieldex/task-templates");
    Claims("tenantId");
    Roles("Director", "Supervisor");
  }

  public override async Task HandleAsync(CancellationToken ct)
  {
    var tenantId = int.Parse(User.FindFirst("tenantId")!.Value);
    var templates = await db.TaskTemplates
      .Where(t => t.TenantId == tenantId && t.IsActive)
      .OrderBy(t => t.Order)
      .ToListAsync(ct);
    await SendOkAsync(templates.Select(TaskTemplateMapper.ToDto).ToList(), ct);
  }
}

public class CreateTaskTemplateEndpoint(AppDbContext db) : Endpoint<CreateTaskTemplateRequest, TaskTemplateDto>
{
  public override void Configure()
  {
    Post("/api/fieldex/task-templates");
    Claims("tenantId");
    Roles("Director", "Supervisor");
  }

  public override async Task HandleAsync(CreateTaskTemplateRequest req, CancellationToken ct)
  {
    var tenantId = int.Parse(User.FindFirst("tenantId")!.Value);

    if (!Enum.TryParse<VisitTaskType>(req.Type, out var taskType))
    { AddError("type", "Invalid task type."); await SendErrorsAsync(400, ct); return; }

    var template = new TaskTemplate
    {
      TenantId = tenantId,
      Order = req.Order,
      Type = taskType,
      Title = req.Title,
      Description = req.Description,
      IsRequired = req.IsRequired,
      MinPhotos = req.MinPhotos,
      NumericUnit = req.NumericUnit,
      IsActive = true
    };
    db.TaskTemplates.Add(template);
    await db.SaveChangesAsync(ct);
    await SendAsync(TaskTemplateMapper.ToDto(template), 201, ct);
  }
}

public class UpdateTaskTemplateEndpoint(AppDbContext db) : Endpoint<UpdateTaskTemplateRequest, TaskTemplateDto>
{
  public override void Configure()
  {
    Put("/api/fieldex/task-templates/{id}");
    Claims("tenantId");
    Roles("Director", "Supervisor");
  }

  public override async Task HandleAsync(UpdateTaskTemplateRequest req, CancellationToken ct)
  {
    var tenantId = int.Parse(User.FindFirst("tenantId")!.Value);
    var id = Route<int>("id");

    var template = await db.TaskTemplates.FirstOrDefaultAsync(t => t.Id == id && t.TenantId == tenantId, ct);
    if (template is null) { await SendNotFoundAsync(ct); return; }

    if (!Enum.TryParse<VisitTaskType>(req.Type, out var taskType))
    { AddError("type", "Invalid task type."); await SendErrorsAsync(400, ct); return; }

    template.Order = req.Order;
    template.Type = taskType;
    template.Title = req.Title;
    template.Description = req.Description;
    template.IsRequired = req.IsRequired;
    template.MinPhotos = req.MinPhotos;
    template.NumericUnit = req.NumericUnit;
    await db.SaveChangesAsync(ct);
    await SendOkAsync(TaskTemplateMapper.ToDto(template), ct);
  }
}

public class DeleteTaskTemplateEndpoint(AppDbContext db) : EndpointWithoutRequest
{
  public override void Configure()
  {
    Delete("/api/fieldex/task-templates/{id}");
    Claims("tenantId");
    Roles("Director", "Supervisor");
  }

  public override async Task HandleAsync(CancellationToken ct)
  {
    var tenantId = int.Parse(User.FindFirst("tenantId")!.Value);
    var id = Route<int>("id");

    var template = await db.TaskTemplates.FirstOrDefaultAsync(t => t.Id == id && t.TenantId == tenantId, ct);
    if (template is null) { await SendNotFoundAsync(ct); return; }

    template.IsActive = false;
    await db.SaveChangesAsync(ct);
    await SendNoContentAsync(ct);
  }
}
