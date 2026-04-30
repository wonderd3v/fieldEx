using wonderd3v.Core.FieldExAggregate;
using wonderd3v.Infrastructure.Data;

namespace wonderd3v.Web.FieldEx.Tasks;

public record ExecutedTaskDto(
    int TaskId,
    string TaskTitle,
    string TaskType,
    string TaskStatus,
    string? ReviewComment,
    DateOnly VisitDate,
    string VisitStatus,
    string PromoterName,
    string PdvName,
    string? PdvCode,
    string? NumericValue,
    string? TextValue,
    string? ChecklistValue,
    List<string> PhotoPaths
);

public record ExecutedTasksRequest
{
    public DateOnly? DateFrom { get; init; }
    public DateOnly? DateTo { get; init; }
    public int? UserId { get; init; }
    public int? PointOfSaleId { get; init; }
    public string? Status { get; init; }
}

public class ExecutedTasksEndpoint(AppDbContext db) : Endpoint<ExecutedTasksRequest, List<ExecutedTaskDto>>
{
    public override void Configure()
    {
        Get("/api/fieldex/tasks/executed");
        Claims("tenantId");
        Roles("Director", "Supervisor");
    }

    public override async Task HandleAsync(ExecutedTasksRequest req, CancellationToken ct)
    {
        var tenantId = int.Parse(User.FindFirst("tenantId")!.Value);

        var completedStatuses = new[] { VisitTaskStatus.Completed, VisitTaskStatus.Approved, VisitTaskStatus.Rejected };

        // Resolve optional status filter
        VisitTaskStatus? statusFilter = null;
        if (!string.IsNullOrWhiteSpace(req.Status))
        {
            if (!Enum.TryParse<VisitTaskStatus>(req.Status, out var parsed))
            {
                AddError("status", "Invalid status value. Must be Completed, Approved, or Rejected.");
                await SendErrorsAsync(400, ct);
                return;
            }
            if (!completedStatuses.Contains(parsed))
            {
                AddError("status", "Status must be one of: Completed, Approved, Rejected.");
                await SendErrorsAsync(400, ct);
                return;
            }
            statusFilter = parsed;
        }

        // Two-step: fetch tasks with navigation data, then project in memory
        // (avoids EF Core translation issues with complex projections)
        var query = db.VisitTasks
            .Include(t => t.Visit)
                .ThenInclude(v => v!.User)
            .Include(t => t.Visit)
                .ThenInclude(v => v!.PointOfSale)
            .Include(t => t.Photos)
            .Where(t => t.Visit!.TenantId == tenantId
                     && completedStatuses.Contains(t.Status));

        if (statusFilter.HasValue)
            query = query.Where(t => t.Status == statusFilter.Value);

        var effectiveDateFrom = req.DateFrom ?? DateOnly.FromDateTime(DateTime.UtcNow.AddDays(-30));
        query = query.Where(t => t.Visit!.PlannedDate >= effectiveDateFrom);

        if (req.DateTo.HasValue)
            query = query.Where(t => t.Visit!.PlannedDate <= req.DateTo.Value);

        if (req.UserId.HasValue)
            query = query.Where(t => t.Visit!.UserId == req.UserId.Value);

        if (req.PointOfSaleId.HasValue)
            query = query.Where(t => t.Visit!.PointOfSaleId == req.PointOfSaleId.Value);

        var tasks = await query
            .OrderByDescending(t => t.Visit!.PlannedDate)
            .ThenBy(t => t.Id)
            .Take(500)
            .ToListAsync(ct);

        var baseUrl = $"{HttpContext.Request.Scheme}://{HttpContext.Request.Host}";

        var result = tasks.Select(t => new ExecutedTaskDto(
            t.Id,
            t.Title,
            t.Type.ToString(),
            t.Status.ToString(),
            t.ReviewComment,
            t.Visit!.PlannedDate,
            t.Visit.Status.ToString(),
            t.Visit.User?.Name ?? "",
            t.Visit.PointOfSale?.Name ?? "",
            t.Visit.PointOfSale?.Code,
            t.CompletedNumericValue?.ToString(),
            t.CompletedTextValue,
            t.CompletedBool.HasValue ? (t.CompletedBool.Value ? "Sí" : "No") : null,
            t.Photos.Select(p => $"{baseUrl}/api/fieldex/uploads/{p.FilePath}").ToList()
        )).ToList();

        await SendOkAsync(result, ct);
    }
}
