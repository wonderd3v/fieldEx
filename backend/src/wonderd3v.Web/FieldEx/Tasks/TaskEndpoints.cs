using System.Security.Claims;
using wonderd3v.Core.FieldExAggregate;
using wonderd3v.Infrastructure.Data;
using wonderd3v.Infrastructure.Storage;

namespace wonderd3v.Web.FieldEx.Tasks;

// ── DTOs ────────────────────────────────────────────────────────────────────

public record ItineraryTaskDto(
  int Id, int ItineraryId, int Order, string Type, string Title,
  string? Description, bool IsRequired, int? MinPhotos, string? NumericUnit);

public record VisitTaskDto(
  int Id, int VisitId, int? SourceTaskId, int Order, string Type, string Title,
  string? Description, bool IsRequired, int? MinPhotos, string? NumericUnit,
  string Status, decimal? CompletedNumericValue, string? CompletedTextValue,
  bool? CompletedBool, string? CompletedAt, int? ReviewedById, string? ReviewedAt,
  string? ReviewComment, List<TaskPhotoDto> Photos, bool IsSystemTask);

public record TaskPhotoDto(int Id, int VisitTaskId, string Url, string UploadedAt, int UploadedById);

public record CreateItineraryTaskRequest(
  int Order, string Type, string Title, string? Description, bool IsRequired,
  int? MinPhotos, string? NumericUnit);

public record UpdateItineraryTaskRequest(
  int Order, string Type, string Title, string? Description, bool IsRequired,
  int? MinPhotos, string? NumericUnit);

public record ReorderItem(int Id, int Order);

public record CompleteVisitTaskRequest(
  decimal? NumericValue, string? TextValue, bool? CompletedBool);

// ── Helpers ──────────────────────────────────────────────────────────────────

file static class TaskMapper
{
  internal static ItineraryTaskDto ToDto(ItineraryTask t) =>
    new(t.Id, t.ItineraryId, t.Order, t.Type.ToString(), t.Title,
        t.Description, t.IsRequired, t.MinPhotos, t.NumericUnit);

  internal static VisitTaskDto ToDto(VisitTask t, string baseUrl) =>
    new(t.Id, t.VisitId, t.SourceTaskId, t.Order, t.Type.ToString(), t.Title,
        t.Description, t.IsRequired, t.MinPhotos, t.NumericUnit,
        t.Status.ToString(), t.CompletedNumericValue, t.CompletedTextValue,
        t.CompletedBool, t.CompletedAt?.ToString("O"), t.ReviewedById,
        t.ReviewedAt?.ToString("O"), t.ReviewComment,
        t.Photos.Select(p => new TaskPhotoDto(
          p.Id, p.VisitTaskId, $"{baseUrl}/api/fieldex/uploads/{p.FilePath}",
          p.UploadedAt.ToString("O"), p.UploadedById)).ToList(),
        t.IsSystemTask);
}

// ── Itinerary template task endpoints ────────────────────────────────────────

public class ListItineraryTasksEndpoint(AppDbContext db) : EndpointWithoutRequest<List<ItineraryTaskDto>>
{
  public override void Configure() { Get("/api/fieldex/itineraries/{id}/tasks"); Claims("tenantId"); }

  public override async Task HandleAsync(CancellationToken ct)
  {
    var tenantId = int.Parse(User.FindFirst("tenantId")!.Value);
    var id = Route<int>("id");

    var itinerary = await db.VisitItineraries.FirstOrDefaultAsync(i => i.Id == id && i.TenantId == tenantId, ct);
    if (itinerary is null) { await SendNotFoundAsync(ct); return; }

    var tasks = await db.ItineraryTasks
      .Where(t => t.ItineraryId == id)
      .OrderBy(t => t.Order)
      .ToListAsync(ct);

    await SendOkAsync(tasks.Select(TaskMapper.ToDto).ToList(), ct);
  }
}

public class CreateItineraryTaskEndpoint(AppDbContext db) : Endpoint<CreateItineraryTaskRequest, ItineraryTaskDto>
{
  public override void Configure()
  {
    Post("/api/fieldex/itineraries/{id}/tasks");
    Claims("tenantId");
    Roles("Director", "Supervisor");
  }

  public override async Task HandleAsync(CreateItineraryTaskRequest req, CancellationToken ct)
  {
    var tenantId = int.Parse(User.FindFirst("tenantId")!.Value);
    var id = Route<int>("id");

    var itinerary = await db.VisitItineraries.FirstOrDefaultAsync(i => i.Id == id && i.TenantId == tenantId, ct);
    if (itinerary is null) { await SendNotFoundAsync(ct); return; }

    if (!Enum.TryParse<VisitTaskType>(req.Type, out var taskType))
    { AddError("type", "Invalid task type."); await SendErrorsAsync(400, ct); return; }

    var task = new ItineraryTask
    {
      ItineraryId = id,
      Order = req.Order,
      Type = taskType,
      Title = req.Title,
      Description = req.Description,
      IsRequired = req.IsRequired,
      MinPhotos = req.MinPhotos,
      NumericUnit = req.NumericUnit
    };
    db.ItineraryTasks.Add(task);
    await db.SaveChangesAsync(ct);
    await SendAsync(TaskMapper.ToDto(task), 201, ct);
  }
}

public class UpdateItineraryTaskEndpoint(AppDbContext db) : Endpoint<UpdateItineraryTaskRequest, ItineraryTaskDto>
{
  public override void Configure()
  {
    Put("/api/fieldex/itinerary-tasks/{taskId}");
    Claims("tenantId");
    Roles("Director", "Supervisor");
  }

  public override async Task HandleAsync(UpdateItineraryTaskRequest req, CancellationToken ct)
  {
    var tenantId = int.Parse(User.FindFirst("tenantId")!.Value);
    var taskId = Route<int>("taskId");

    var task = await db.ItineraryTasks
      .Include(t => t.Itinerary)
      .FirstOrDefaultAsync(t => t.Id == taskId && t.Itinerary!.TenantId == tenantId, ct);
    if (task is null) { await SendNotFoundAsync(ct); return; }

    if (!Enum.TryParse<VisitTaskType>(req.Type, out var taskType))
    { AddError("type", "Invalid task type."); await SendErrorsAsync(400, ct); return; }

    task.Order = req.Order;
    task.Type = taskType;
    task.Title = req.Title;
    task.Description = req.Description;
    task.IsRequired = req.IsRequired;
    task.MinPhotos = req.MinPhotos;
    task.NumericUnit = req.NumericUnit;
    await db.SaveChangesAsync(ct);
    await SendOkAsync(TaskMapper.ToDto(task), ct);
  }
}

public class DeleteItineraryTaskEndpoint(AppDbContext db) : EndpointWithoutRequest
{
  public override void Configure()
  {
    Delete("/api/fieldex/itinerary-tasks/{taskId}");
    Claims("tenantId");
    Roles("Director", "Supervisor");
  }

  public override async Task HandleAsync(CancellationToken ct)
  {
    var tenantId = int.Parse(User.FindFirst("tenantId")!.Value);
    var taskId = Route<int>("taskId");

    var task = await db.ItineraryTasks
      .Include(t => t.Itinerary)
      .FirstOrDefaultAsync(t => t.Id == taskId && t.Itinerary!.TenantId == tenantId, ct);
    if (task is null) { await SendNotFoundAsync(ct); return; }

    db.ItineraryTasks.Remove(task);
    await db.SaveChangesAsync(ct);
    await SendNoContentAsync(ct);
  }
}

public class ReorderItineraryTasksEndpoint(AppDbContext db) : Endpoint<List<ReorderItem>>
{
  public override void Configure()
  {
    Put("/api/fieldex/itineraries/{id}/tasks/reorder");
    Claims("tenantId");
    Roles("Director", "Supervisor");
  }

  public override async Task HandleAsync(List<ReorderItem> req, CancellationToken ct)
  {
    var tenantId = int.Parse(User.FindFirst("tenantId")!.Value);
    var id = Route<int>("id");

    var itinerary = await db.VisitItineraries.FirstOrDefaultAsync(i => i.Id == id && i.TenantId == tenantId, ct);
    if (itinerary is null) { await SendNotFoundAsync(ct); return; }

    var tasks = await db.ItineraryTasks.Where(t => t.ItineraryId == id).ToListAsync(ct);
    foreach (var item in req)
    {
      var task = tasks.FirstOrDefault(t => t.Id == item.Id);
      if (task is not null) task.Order = item.Order;
    }
    await db.SaveChangesAsync(ct);
    await SendNoContentAsync(ct);
  }
}

// ── Visit task endpoints ──────────────────────────────────────────────────────

public class ListVisitTasksEndpoint(AppDbContext db) : EndpointWithoutRequest<List<VisitTaskDto>>
{
  public override void Configure() { Get("/api/fieldex/visits/{id}/tasks"); Claims("tenantId"); }

  public override async Task HandleAsync(CancellationToken ct)
  {
    var tenantId = int.Parse(User.FindFirst("tenantId")!.Value);
    var id = Route<int>("id");

    var visit = await db.Visits.FirstOrDefaultAsync(v => v.Id == id && v.TenantId == tenantId, ct);
    if (visit is null) { await SendNotFoundAsync(ct); return; }

    var tasks = await db.VisitTasks
      .Include(t => t.Photos)
      .Where(t => t.VisitId == id)
      .OrderBy(t => t.Order)
      .ToListAsync(ct);

    var baseUrl = $"{HttpContext.Request.Scheme}://{HttpContext.Request.Host}";
    await SendOkAsync(tasks.Select(t => TaskMapper.ToDto(t, baseUrl)).ToList(), ct);
  }
}

public class CompleteVisitTaskEndpoint(AppDbContext db) : Endpoint<CompleteVisitTaskRequest, VisitTaskDto>
{
  public override void Configure()
  {
    Post("/api/fieldex/visit-tasks/{taskId}/complete");
    Claims("tenantId");
  }

  public override async Task HandleAsync(CompleteVisitTaskRequest req, CancellationToken ct)
  {
    var tenantId = int.Parse(User.FindFirst("tenantId")!.Value);
    var userId = int.Parse(User.FindFirst(ClaimTypes.NameIdentifier)!.Value);
    var role = User.FindFirst(ClaimTypes.Role)?.Value;
    var taskId = Route<int>("taskId");

    var task = await db.VisitTasks
      .Include(t => t.Visit)
      .Include(t => t.Photos)
      .FirstOrDefaultAsync(t => t.Id == taskId && t.Visit!.TenantId == tenantId, ct);
    if (task is null) { await SendNotFoundAsync(ct); return; }

    var isElevatedRole = role == nameof(UserRole.Director) || role == nameof(UserRole.Supervisor);
    if (!isElevatedRole && task.Visit!.UserId != userId)
    { await SendForbiddenAsync(ct); return; }

    if (task.Status == VisitTaskStatus.Approved)
    { AddError("status", "Task is already approved."); await SendErrorsAsync(409, ct); return; }

    if (!task.IsSystemTask)
    {
      var systemTaskPending = await db.VisitTasks
        .AnyAsync(t => t.VisitId == task.VisitId && t.IsSystemTask && t.Status == VisitTaskStatus.Pending, ct);
      if (systemTaskPending)
      {
        await SendStringAsync("{\"message\":\"Completa la foto de llegada primero.\"}", 422, "application/json");
        return;
      }
    }

    task.Status = VisitTaskStatus.Completed;
    task.CompletedNumericValue = req.NumericValue;
    task.CompletedTextValue = req.TextValue;
    task.CompletedBool = req.CompletedBool;
    task.CompletedAt = DateTimeOffset.UtcNow;
    // Clear review fields if this is a resubmission after rejection
    task.ReviewedById = null;
    task.ReviewedAt = null;
    task.ReviewComment = null;
    await db.SaveChangesAsync(ct);

    var baseUrl = $"{HttpContext.Request.Scheme}://{HttpContext.Request.Host}";
    await SendOkAsync(TaskMapper.ToDto(task, baseUrl), ct);
  }
}

public class UploadTaskPhotoEndpoint(AppDbContext db, IPhotoStorage photoStorage)
  : EndpointWithoutRequest<TaskPhotoDto>
{
  public override void Configure()
  {
    Post("/api/fieldex/visit-tasks/{taskId}/photos");
    Claims("tenantId");
    AllowFileUploads();
  }

  public override async Task HandleAsync(CancellationToken ct)
  {
    var tenantId = int.Parse(User.FindFirst("tenantId")!.Value);
    var userId = int.Parse(User.FindFirst(ClaimTypes.NameIdentifier)!.Value);
    var role = User.FindFirst(ClaimTypes.Role)?.Value;
    var taskId = Route<int>("taskId");

    var task = await db.VisitTasks
      .Include(t => t.Visit)
      .FirstOrDefaultAsync(t => t.Id == taskId && t.Visit!.TenantId == tenantId, ct);
    if (task is null) { await SendNotFoundAsync(ct); return; }

    var isElevatedRole = role == nameof(UserRole.Director) || role == nameof(UserRole.Supervisor);
    if (!isElevatedRole && task.Visit!.UserId != userId)
    { await SendForbiddenAsync(ct); return; }

    if (!task.IsSystemTask)
    {
      var systemTaskPending = await db.VisitTasks
        .AnyAsync(t => t.VisitId == task.VisitId && t.IsSystemTask && t.Status == VisitTaskStatus.Pending, ct);
      if (systemTaskPending)
      {
        await SendStringAsync("{\"message\":\"Completa la foto de llegada primero.\"}", 422, "application/json");
        return;
      }
    }

    var file = Files.FirstOrDefault();
    if (file is null) { AddError("file", "No file provided."); await SendErrorsAsync(400, ct); return; }

    var ext = Path.GetExtension(file.FileName).ToLowerInvariant();
    if (ext is not ".jpg" and not ".jpeg" and not ".png" and not ".webp")
    { AddError("file", "Only JPEG, PNG, and WebP files are accepted."); await SendErrorsAsync(415, ct); return; }

    if (file.Length > 10 * 1024 * 1024)
    { AddError("file", "File exceeds the 10 MB limit."); await SendErrorsAsync(400, ct); return; }

    string relativePath;
    using (var stream = file.OpenReadStream())
      relativePath = await photoStorage.SaveAsync(stream, ext, $"visits/{task.VisitId}", ct);

    var photo = new TaskPhoto
    {
      VisitTaskId = taskId,
      FilePath = relativePath,
      UploadedAt = DateTimeOffset.UtcNow,
      UploadedById = userId
    };
    db.TaskPhotos.Add(photo);
    await db.SaveChangesAsync(ct);

    var baseUrl = $"{HttpContext.Request.Scheme}://{HttpContext.Request.Host}";
    await SendAsync(
      new TaskPhotoDto(photo.Id, photo.VisitTaskId,
        $"{baseUrl}/api/fieldex/uploads/{photo.FilePath}",
        photo.UploadedAt.ToString("O"), photo.UploadedById), 201, ct);
  }
}

public class DeleteTaskPhotoEndpoint(AppDbContext db, IPhotoStorage photoStorage) : EndpointWithoutRequest
{
  public override void Configure()
  {
    Delete("/api/fieldex/task-photos/{photoId}");
    Claims("tenantId");
  }

  public override async Task HandleAsync(CancellationToken ct)
  {
    var tenantId = int.Parse(User.FindFirst("tenantId")!.Value);
    var userId = int.Parse(User.FindFirst(ClaimTypes.NameIdentifier)!.Value);
    var role = User.FindFirst(ClaimTypes.Role)?.Value;
    var photoId = Route<int>("photoId");

    var photo = await db.TaskPhotos
      .Include(p => p.VisitTask)
      .ThenInclude(t => t!.Visit)
      .FirstOrDefaultAsync(p => p.Id == photoId && p.VisitTask!.Visit!.TenantId == tenantId, ct);
    if (photo is null) { await SendNotFoundAsync(ct); return; }

    var isElevatedRole = role == nameof(UserRole.Director) || role == nameof(UserRole.Supervisor);
    if (!isElevatedRole && photo.VisitTask!.Visit!.UserId != userId)
    { await SendForbiddenAsync(ct); return; }

    await photoStorage.DeleteAsync(photo.FilePath, ct);
    db.TaskPhotos.Remove(photo);
    await db.SaveChangesAsync(ct);
    await SendNoContentAsync(ct);
  }
}

// ── Review endpoints ──────────────────────────────────────────────────────────

public record ApproveVisitTaskRequest(string? Comment);
public record RejectVisitTaskRequest(string? Comment);

public class ApproveVisitTaskEndpoint(AppDbContext db) : Endpoint<ApproveVisitTaskRequest, VisitTaskDto>
{
  public override void Configure()
  {
    Post("/api/fieldex/visit-tasks/{taskId}/approve");
    Claims("tenantId");
    Roles("Director", "Supervisor");
  }

  public override async Task HandleAsync(ApproveVisitTaskRequest req, CancellationToken ct)
  {
    var tenantId = int.Parse(User.FindFirst("tenantId")!.Value);
    var reviewerId = int.Parse(User.FindFirst(ClaimTypes.NameIdentifier)!.Value);
    var taskId = Route<int>("taskId");

    var task = await db.VisitTasks
      .Include(t => t.Visit)
      .Include(t => t.Photos)
      .FirstOrDefaultAsync(t => t.Id == taskId && t.Visit!.TenantId == tenantId, ct);
    if (task is null) { await SendNotFoundAsync(ct); return; }

    if (task.Status != VisitTaskStatus.Completed)
    { AddError("status", "Only Completed tasks can be approved."); await SendErrorsAsync(409, ct); return; }

    task.Status = VisitTaskStatus.Approved;
    task.ReviewedById = reviewerId;
    task.ReviewedAt = DateTimeOffset.UtcNow;
    task.ReviewComment = req.Comment;
    await db.SaveChangesAsync(ct);

    var baseUrl = $"{HttpContext.Request.Scheme}://{HttpContext.Request.Host}";
    await SendOkAsync(TaskMapper.ToDto(task, baseUrl), ct);
  }
}

public class RejectVisitTaskEndpoint(AppDbContext db) : Endpoint<RejectVisitTaskRequest, VisitTaskDto>
{
  public override void Configure()
  {
    Post("/api/fieldex/visit-tasks/{taskId}/reject");
    Claims("tenantId");
    Roles("Director", "Supervisor");
  }

  public override async Task HandleAsync(RejectVisitTaskRequest req, CancellationToken ct)
  {
    var tenantId = int.Parse(User.FindFirst("tenantId")!.Value);
    var reviewerId = int.Parse(User.FindFirst(ClaimTypes.NameIdentifier)!.Value);
    var taskId = Route<int>("taskId");

    if (string.IsNullOrWhiteSpace(req.Comment))
    { AddError("comment", "A rejection comment is required."); await SendErrorsAsync(400, ct); return; }

    var task = await db.VisitTasks
      .Include(t => t.Visit)
      .Include(t => t.Photos)
      .FirstOrDefaultAsync(t => t.Id == taskId && t.Visit!.TenantId == tenantId, ct);
    if (task is null) { await SendNotFoundAsync(ct); return; }

    if (task.Status != VisitTaskStatus.Completed)
    { AddError("status", "Only Completed tasks can be rejected."); await SendErrorsAsync(409, ct); return; }

    task.Status = VisitTaskStatus.Rejected;
    task.ReviewedById = reviewerId;
    task.ReviewedAt = DateTimeOffset.UtcNow;
    task.ReviewComment = req.Comment;
    await db.SaveChangesAsync(ct);

    var baseUrl = $"{HttpContext.Request.Scheme}://{HttpContext.Request.Host}";
    await SendOkAsync(TaskMapper.ToDto(task, baseUrl), ct);
  }
}
