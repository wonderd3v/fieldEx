# Visit Tasks & Photo Evidence — Slice 2 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add supervisor approve/reject review flow for completed tasks, a pending-review queue endpoint, and a `ReviewQueuePage` so Directors/Supervisors can action mercaderista task completions.

**Architecture:** Two new endpoint classes (`ApproveVisitTaskEndpoint`, `RejectVisitTaskEndpoint`) appended to the existing `TaskEndpoints.cs`. A new `GetPendingReviewVisitsEndpoint` added to `VisitEndpoints.cs` that returns visits with ≥1 Completed task (counts only, not full task payloads). The `TaskList` component gains a `canReview` prop toggling Approve/Reject buttons on Completed task rows; both mutations also invalidate the `pending-review-visits` query cache key. `ReviewQueuePage` uses the queue endpoint as its data source and renders `TaskList` per expanded visit with `canReview=true`.

**Tech Stack:** .NET 9, FastEndpoints, EF Core + PostgreSQL (Npgsql), React 19 + TypeScript, React Query, Tailwind CSS v4, Axios, Vite.

---

## File Map

**Modify:**
- `backend/src/wonderd3v.Web/FieldEx/Tasks/TaskEndpoints.cs` — append `ApproveVisitTaskRequest`, `RejectVisitTaskRequest`, `ApproveVisitTaskEndpoint`, `RejectVisitTaskEndpoint`
- `backend/src/wonderd3v.Web/FieldEx/Visits/VisitEndpoints.cs` — append `PendingReviewVisitDto`, `GetPendingReviewVisitsEndpoint`
- `frontend/src/lib/api.ts` — add `PendingReviewVisit` type + 3 functions
- `frontend/src/components/TaskList.tsx` — add `canReview` prop + Approve/Reject row controls
- `frontend/src/pages/VisitsPage.tsx` — pass `canReview={canManage}` to `TaskList`
- `frontend/src/App.tsx` — add `/review-queue` route
- `frontend/src/components/Layout.tsx` — add nav entry for Cola de revisión

**Create:**
- `backend/tests/wonderd3v.FunctionalTests/ApiEndpoints/FieldEx/VisitTaskReviewEndpointTests.cs`
- `frontend/src/pages/ReviewQueuePage.tsx`

---

## Task 1: Backend — Approve/Reject Endpoints (TDD)

**Files:**
- Create: `backend/tests/wonderd3v.FunctionalTests/ApiEndpoints/FieldEx/VisitTaskReviewEndpointTests.cs`
- Modify: `backend/src/wonderd3v.Web/FieldEx/Tasks/TaskEndpoints.cs`

- [ ] **Step 1: Write failing functional tests**

Create `backend/tests/wonderd3v.FunctionalTests/ApiEndpoints/FieldEx/VisitTaskReviewEndpointTests.cs`:

```csharp
using System.Net;
using System.Net.Http.Headers;
using System.Net.Http.Json;

namespace wonderd3v.FunctionalTests.ApiEndpoints.FieldEx;

[Collection("Sequential")]
public class VisitTaskReviewEndpointTests(CustomWebApplicationFactory<Program> factory)
  : IClassFixture<CustomWebApplicationFactory<Program>>
{
  private readonly HttpClient _adminClient = factory.CreateClient();
  private readonly HttpClient _anaClient = factory.CreateClient();
  private static readonly string Today = DateOnly.FromDateTime(DateTime.Today).ToString("yyyy-MM-dd");
  private bool _adminAuthenticated;
  private bool _anaAuthenticated;

  private async Task AuthenticateAdminAsync()
  {
    if (_adminAuthenticated) return;
    var resp = await _adminClient.PostAsJsonAsync("/api/fieldex/auth/login",
      new { username = "admin", password = "123456" });
    resp.EnsureSuccessStatusCode();
    var login = await resp.Content.ReadFromJsonAsync<LoginResponse>();
    _adminClient.DefaultRequestHeaders.Authorization =
      new AuthenticationHeaderValue("Bearer", login!.AccessToken);
    _adminAuthenticated = true;
  }

  private async Task AuthenticateAnaAsync()
  {
    if (_anaAuthenticated) return;
    var resp = await _anaClient.PostAsJsonAsync("/api/fieldex/auth/login",
      new { username = "ana.rodriguez", password = "123456" });
    resp.EnsureSuccessStatusCode();
    var login = await resp.Content.ReadFromJsonAsync<LoginResponse>();
    _anaClient.DefaultRequestHeaders.Authorization =
      new AuthenticationHeaderValue("Bearer", login!.AccessToken);
    _anaAuthenticated = true;
  }

  // Returns (visitId, taskId) for a Completed task owned by Ana
  private async Task<(int visitId, int taskId)> GetCompletedTaskAsync()
  {
    await AuthenticateAdminAsync();
    await AuthenticateAnaAsync();

    // 1. Create itinerary
    var itinCreate = new
    {
      userId = 3, pointOfSaleId = 1,
      name = $"Review test itinerary {Guid.NewGuid()}",
      daysOfWeekMask = 127, startDate = Today,
      endDate = DateOnly.FromDateTime(DateTime.Today.AddDays(14)).ToString("yyyy-MM-dd")
    };
    var itinResp = await _adminClient.PostAsJsonAsync("/api/fieldex/itineraries", itinCreate);
    itinResp.EnsureSuccessStatusCode();
    var itin = await itinResp.Content.ReadFromJsonAsync<ItineraryTestDto>();

    // 2. Add a Checklist task template
    var taskCreate = new { order = 1, type = "Checklist", title = "Review test task", isRequired = true };
    var taskResp = await _adminClient.PostAsJsonAsync($"/api/fieldex/itineraries/{itin!.Id}/tasks", taskCreate);
    taskResp.EnsureSuccessStatusCode();

    // 3. Re-materialize so visits have the task
    await _adminClient.PutAsJsonAsync($"/api/fieldex/itineraries/{itin.Id}", itinCreate);

    // 4. Get the updated itinerary to read Upcoming dates
    var getItinResp = await _adminClient.GetAsync($"/api/fieldex/itineraries/{itin.Id}");
    var updatedItin = await getItinResp.Content.ReadFromJsonAsync<ItineraryTestDto>();
    var visitDate = updatedItin!.Upcoming.First();

    // 5. Find the materialized visit
    var visitsResp = await _adminClient.GetAsync($"/api/fieldex/visits?date={visitDate}");
    visitsResp.EnsureSuccessStatusCode();
    var visits = await visitsResp.Content.ReadFromJsonAsync<List<ReviewVisitWithItineraryDto>>();
    var visit = visits!.First(v => v.ItineraryId == itin.Id);

    // 6. Check in as Ana
    var checkinResp = await _anaClient.PostAsJsonAsync($"/api/fieldex/visits/{visit.Id}/checkin",
      new { latitude = 18.4861, longitude = -69.9312 });
    checkinResp.EnsureSuccessStatusCode();

    // 7. Get the visit task
    var tasksResp = await _anaClient.GetAsync($"/api/fieldex/visits/{visit.Id}/tasks");
    tasksResp.EnsureSuccessStatusCode();
    var tasks = await tasksResp.Content.ReadFromJsonAsync<List<ReviewVisitTaskDto>>();
    var taskId = tasks!.First().Id;

    // 8. Complete the task as Ana
    var completeResp = await _anaClient.PostAsJsonAsync(
      $"/api/fieldex/visit-tasks/{taskId}/complete",
      new { completedBool = true });
    completeResp.EnsureSuccessStatusCode();

    return (visit.Id, taskId);
  }

  // ── Approve tests ────────────────────────────────────────────────────────────

  [Fact]
  public async Task ApproveVisitTask_SetsStatusApproved()
  {
    var (_, taskId) = await GetCompletedTaskAsync();

    var resp = await _adminClient.PostAsJsonAsync(
      $"/api/fieldex/visit-tasks/{taskId}/approve",
      new { comment = "Looks good" });

    resp.StatusCode.ShouldBe(HttpStatusCode.OK);
    var updated = await resp.Content.ReadFromJsonAsync<ReviewVisitTaskDto>();
    updated!.Status.ShouldBe("Approved");
    updated.ReviewComment.ShouldBe("Looks good");
    updated.ReviewedAt.ShouldNotBeNull();
  }

  [Fact]
  public async Task ApproveVisitTask_Returns409_WhenNotCompleted()
  {
    await AuthenticateAdminAsync();

    // Task 1 on itinerary 1 is seeded but not completed — status is Pending
    // Get an itinerary visit task that is Pending
    var itinCreate = new
    {
      userId = 3, pointOfSaleId = 1, name = $"Pending approve test {Guid.NewGuid()}",
      daysOfWeekMask = 127, startDate = Today,
      endDate = DateOnly.FromDateTime(DateTime.Today.AddDays(14)).ToString("yyyy-MM-dd")
    };
    var itinResp = await _adminClient.PostAsJsonAsync("/api/fieldex/itineraries", itinCreate);
    itinResp.EnsureSuccessStatusCode();
    var itin = await itinResp.Content.ReadFromJsonAsync<ItineraryTestDto>();

    await _adminClient.PostAsJsonAsync($"/api/fieldex/itineraries/{itin!.Id}/tasks",
      new { order = 1, type = "Text", title = "Pending task", isRequired = true });
    await _adminClient.PutAsJsonAsync($"/api/fieldex/itineraries/{itin.Id}", itinCreate);

    var getItinResp = await _adminClient.GetAsync($"/api/fieldex/itineraries/{itin.Id}");
    var updatedItin = await getItinResp.Content.ReadFromJsonAsync<ItineraryTestDto>();
    var visitDate = updatedItin!.Upcoming.First();

    var visitsResp = await _adminClient.GetAsync($"/api/fieldex/visits?date={visitDate}");
    var visits = await visitsResp.Content.ReadFromJsonAsync<List<ReviewVisitWithItineraryDto>>();
    var visit = visits!.First(v => v.ItineraryId == itin.Id);

    var tasksResp = await _adminClient.GetAsync($"/api/fieldex/visits/{visit.Id}/tasks");
    var tasks = await tasksResp.Content.ReadFromJsonAsync<List<ReviewVisitTaskDto>>();
    var taskId = tasks!.First().Id; // Still Pending

    var resp = await _adminClient.PostAsJsonAsync(
      $"/api/fieldex/visit-tasks/{taskId}/approve", new { });
    resp.StatusCode.ShouldBe(HttpStatusCode.Conflict);
  }

  [Fact]
  public async Task ApproveVisitTask_Returns403_WhenMercaderista()
  {
    await AuthenticateAdminAsync();
    await AuthenticateAnaAsync();
    var (_, taskId) = await GetCompletedTaskAsync();

    var resp = await _anaClient.PostAsJsonAsync(
      $"/api/fieldex/visit-tasks/{taskId}/approve", new { });
    resp.StatusCode.ShouldBe(HttpStatusCode.Forbidden);
  }

  // ── Reject tests ─────────────────────────────────────────────────────────────

  [Fact]
  public async Task RejectVisitTask_SetsStatusRejected_WithComment()
  {
    var (_, taskId) = await GetCompletedTaskAsync();

    var resp = await _adminClient.PostAsJsonAsync(
      $"/api/fieldex/visit-tasks/{taskId}/reject",
      new { comment = "Photo is blurry" });

    resp.StatusCode.ShouldBe(HttpStatusCode.OK);
    var updated = await resp.Content.ReadFromJsonAsync<ReviewVisitTaskDto>();
    updated!.Status.ShouldBe("Rejected");
    updated.ReviewComment.ShouldBe("Photo is blurry");
    updated.ReviewedAt.ShouldNotBeNull();
  }

  [Fact]
  public async Task RejectVisitTask_Returns400_WhenCommentMissing()
  {
    var (_, taskId) = await GetCompletedTaskAsync();

    var resp = await _adminClient.PostAsJsonAsync(
      $"/api/fieldex/visit-tasks/{taskId}/reject",
      new { comment = "" }); // empty comment

    resp.StatusCode.ShouldBe(HttpStatusCode.BadRequest);
  }
}

// DTOs local to this test file
file record ReviewVisitWithItineraryDto(
  int Id, int UserId, int PointOfSaleId, int? ItineraryId, string Status, string PlannedDate);

file record ReviewVisitTaskDto(
  int Id, int VisitId, string Type, string Title, string Status,
  string? CompletedAt, string? ReviewedAt, string? ReviewComment, List<object> Photos);
```

- [ ] **Step 2: Run tests to verify they fail**

```bash
cd backend
dotnet test tests/wonderd3v.FunctionalTests --filter "VisitTaskReviewEndpointTests"
```

Expected: Tests fail with 404 (endpoints not yet registered).

- [ ] **Step 3: Add request records and endpoint classes to `TaskEndpoints.cs`**

Append the following to the end of `backend/src/wonderd3v.Web/FieldEx/Tasks/TaskEndpoints.cs` (before the final line, after `DeleteTaskPhotoEndpoint`):

```csharp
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
```

- [ ] **Step 4: Build to verify zero warnings**

```bash
cd backend
dotnet build
```

Expected: Build succeeded. 0 Warning(s). 0 Error(s).

- [ ] **Step 5: Run tests to verify they pass**

```bash
cd backend
dotnet test tests/wonderd3v.FunctionalTests --filter "VisitTaskReviewEndpointTests" --logger "console;verbosity=normal"
```

Expected: All approve/reject tests pass (the pending-review tests will still be in the file but not yet — add them in Task 2).

- [ ] **Step 6: Commit**

```bash
git add backend/src/wonderd3v.Web/FieldEx/Tasks/TaskEndpoints.cs \
        backend/tests/wonderd3v.FunctionalTests/ApiEndpoints/FieldEx/VisitTaskReviewEndpointTests.cs
git commit -m "$(cat <<'EOF'
feat: add approve/reject endpoints for completed visit tasks

Directors and Supervisors can approve or reject a Completed task.
Reject requires a non-empty comment. Both endpoints return the updated
VisitTaskDto. Non-Completed tasks return 409.

Co-Authored-By: Claude Sonnet 4.6 <noreply@anthropic.com>
EOF
)"
```

---

## Task 2: Backend — Pending Review Endpoint (TDD)

**Files:**
- Modify: `backend/src/wonderd3v.Web/FieldEx/Visits/VisitEndpoints.cs`
- Modify: `backend/tests/wonderd3v.FunctionalTests/ApiEndpoints/FieldEx/VisitTaskReviewEndpointTests.cs`

- [ ] **Step 1: Add two pending-review tests to `VisitTaskReviewEndpointTests.cs`**

Inside the `VisitTaskReviewEndpointTests` class, after the existing reject tests, add:

```csharp
// ── Pending review queue tests ────────────────────────────────────────────────

[Fact]
public async Task GetPendingReviewVisits_ReturnsVisitWithCompletedTask()
{
  var (visitId, _) = await GetCompletedTaskAsync();

  var resp = await _adminClient.GetAsync("/api/fieldex/visits/pending-review");
  resp.StatusCode.ShouldBe(HttpStatusCode.OK);

  var visits = await resp.Content.ReadFromJsonAsync<List<PendingReviewVisitTestDto>>();
  visits.ShouldNotBeNull();
  visits.ShouldContain(v => v.Id == visitId && v.TasksAwaitingReview >= 1);
}

[Fact]
public async Task GetPendingReviewVisits_Returns403_WhenMercaderista()
{
  await AuthenticateAnaAsync();

  var resp = await _anaClient.GetAsync("/api/fieldex/visits/pending-review");
  resp.StatusCode.ShouldBe(HttpStatusCode.Forbidden);
}
```

Also add the `PendingReviewVisitTestDto` to the `file record` block at the bottom of the file:

```csharp
file record PendingReviewVisitTestDto(
  int Id, int UserId, string UserName, int PointOfSaleId, string PdvName,
  string PlannedDate, string VisitStatus, int TasksAwaitingReview, int TasksTotal);
```

- [ ] **Step 2: Run new tests to verify they fail**

```bash
cd backend
dotnet test tests/wonderd3v.FunctionalTests --filter "GetPendingReview"
```

Expected: FAIL — 404 (endpoint not found).

- [ ] **Step 3: Add `PendingReviewVisitDto` and endpoint to `VisitEndpoints.cs`**

Append to the end of `backend/src/wonderd3v.Web/FieldEx/Visits/VisitEndpoints.cs`:

```csharp
public record PendingReviewVisitDto(
  int Id, int UserId, string UserName, int PointOfSaleId, string PdvName,
  string PlannedDate, string VisitStatus, int TasksAwaitingReview, int TasksTotal);

public class GetPendingReviewVisitsEndpoint(AppDbContext db)
  : EndpointWithoutRequest<List<PendingReviewVisitDto>>
{
  public override void Configure()
  {
    Get("/api/fieldex/visits/pending-review");
    Claims("tenantId");
    Roles("Director", "Supervisor");
  }

  public override async Task HandleAsync(CancellationToken ct)
  {
    var tenantId = int.Parse(User.FindFirst("tenantId")!.Value);

    var visits = await db.Visits
      .Include(v => v.User)
      .Include(v => v.PointOfSale)
      .Include(v => v.Tasks)
      .Where(v => v.TenantId == tenantId && v.Tasks.Any(t => t.Status == VisitTaskStatus.Completed))
      .OrderByDescending(v => v.PlannedDate)
      .ToListAsync(ct);

    var result = visits.Select(v => new PendingReviewVisitDto(
      v.Id, v.UserId, v.User?.Name ?? "", v.PointOfSaleId, v.PointOfSale?.Name ?? "",
      v.PlannedDate.ToString("yyyy-MM-dd"), v.Status.ToString(),
      v.Tasks.Count(t => t.Status == VisitTaskStatus.Completed),
      v.Tasks.Count
    )).ToList();

    await SendOkAsync(result, ct);
  }
}
```

The `using` for `VisitTaskStatus` is already available through the `wonderd3v.Core.FieldExAggregate` namespace imported at the top of `VisitEndpoints.cs`.

- [ ] **Step 4: Build to verify zero warnings**

```bash
cd backend
dotnet build
```

Expected: Build succeeded. 0 Warning(s). 0 Error(s).

- [ ] **Step 5: Run all review tests to verify they pass**

```bash
cd backend
dotnet test tests/wonderd3v.FunctionalTests --filter "VisitTaskReviewEndpointTests"
```

Expected: All tests pass.

- [ ] **Step 6: Commit**

```bash
git add backend/src/wonderd3v.Web/FieldEx/Visits/VisitEndpoints.cs \
        backend/tests/wonderd3v.FunctionalTests/ApiEndpoints/FieldEx/VisitTaskReviewEndpointTests.cs
git commit -m "$(cat <<'EOF'
feat: add GET /visits/pending-review endpoint for supervisor queue

Returns visits in the tenant that have at least one Completed task
awaiting review. Includes per-visit task counts for the queue UI.
Dir/Sup only. Ordered by planned date descending.

Co-Authored-By: Claude Sonnet 4.6 <noreply@anthropic.com>
EOF
)"
```

---

## Task 3: Frontend — api.ts Types + Functions

**Files:**
- Modify: `frontend/src/lib/api.ts`

- [ ] **Step 1: Add `PendingReviewVisit` interface after the existing Tasks section**

In `api.ts`, find the line `export const deleteTaskPhoto = (photoId: number) =>` and add after the entire task functions block (before the `// Coverage` comment):

```ts
export interface PendingReviewVisit {
  id: number
  userId: number
  userName: string
  pointOfSaleId: number
  pdvName: string
  plannedDate: string
  visitStatus: string
  tasksAwaitingReview: number
  tasksTotal: number
}

export const approveVisitTask = (taskId: number, comment?: string) =>
  api.post<VisitTask>(`/visit-tasks/${taskId}/approve`, { comment: comment ?? null })

export const rejectVisitTask = (taskId: number, comment: string) =>
  api.post<VisitTask>(`/visit-tasks/${taskId}/reject`, { comment })

export const getPendingReviewVisits = () =>
  api.get<PendingReviewVisit[]>('/visits/pending-review')
```

- [ ] **Step 2: Build to verify TypeScript compiles cleanly**

```bash
cd frontend
npm run build
```

Expected: No TypeScript errors. Bundle produced.

- [ ] **Step 3: Commit**

```bash
git add frontend/src/lib/api.ts
git commit -m "$(cat <<'EOF'
feat: add review API types and functions to api.ts

PendingReviewVisit type + approveVisitTask, rejectVisitTask,
getPendingReviewVisits functions wired to the new backend endpoints.

Co-Authored-By: Claude Sonnet 4.6 <noreply@anthropic.com>
EOF
)"
```

---

## Task 4: Frontend — TaskList Review Controls + VisitsPage Wiring

**Files:**
- Modify: `frontend/src/components/TaskList.tsx`
- Modify: `frontend/src/pages/VisitsPage.tsx`

- [ ] **Step 1: Replace the entire `TaskList.tsx` with the updated version**

The full new content of `frontend/src/components/TaskList.tsx`:

```tsx
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import {
  listVisitTasks, completeVisitTask, approveVisitTask, rejectVisitTask,
  type VisitTask, type VisitTaskStatus,
} from '../lib/api'
import PhotoUpload from './PhotoUpload'
import { clsx } from 'clsx'
import { CheckCircle, Clock, XCircle } from 'lucide-react'
import { useState } from 'react'

const STATUS_CONFIG: Record<VisitTaskStatus, { label: string; icon: React.ReactNode; className: string }> = {
  Pending:   { label: 'Pendiente',  icon: <Clock size={13} />,        className: 'text-gray-500 bg-gray-100' },
  Completed: { label: 'Completada', icon: <CheckCircle size={13} />,  className: 'text-blue-700 bg-blue-100' },
  Approved:  { label: 'Aprobada',   icon: <CheckCircle size={13} />,  className: 'text-green-700 bg-green-100' },
  Rejected:  { label: 'Rechazada',  icon: <XCircle size={13} />,      className: 'text-red-700 bg-red-100' },
}

function TaskRow({
  task, visitId, canComplete, canReview,
}: {
  task: VisitTask
  visitId: number
  canComplete: boolean
  canReview: boolean
}) {
  const qc = useQueryClient()
  const [numVal, setNumVal] = useState(task.completedNumericValue?.toString() ?? '')
  const [textVal, setTextVal] = useState(task.completedTextValue ?? '')
  const [boolVal, setBoolVal] = useState(task.completedBool ?? false)
  const [rejectComment, setRejectComment] = useState('')
  const [showRejectForm, setShowRejectForm] = useState(false)

  const invalidate = () => {
    qc.invalidateQueries({ queryKey: ['visit-tasks', visitId] })
    qc.invalidateQueries({ queryKey: ['pending-review-visits'] })
  }

  const completeMut = useMutation({
    mutationFn: () => completeVisitTask({
      taskId: task.id,
      data: {
        numericValue: task.type === 'Numeric' ? parseFloat(numVal) : undefined,
        textValue: task.type === 'Text' ? textVal : undefined,
        completedBool: task.type === 'Checklist' ? boolVal : undefined,
      },
    }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['visit-tasks', visitId] }),
  })

  const approveMut = useMutation({
    mutationFn: (comment?: string) => approveVisitTask(task.id, comment),
    onSuccess: invalidate,
  })

  const rejectMut = useMutation({
    mutationFn: () => rejectVisitTask(task.id, rejectComment),
    onSuccess: () => {
      invalidate()
      setShowRejectForm(false)
      setRejectComment('')
    },
  })

  const alreadyDone = task.status === 'Completed' || task.status === 'Approved'
  const cfg = STATUS_CONFIG[task.status]

  return (
    <div className="py-3 border-b last:border-0">
      <div className="flex items-start justify-between gap-2">
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2">
            <span className="text-sm font-medium text-gray-800">{task.title}</span>
            {!task.isRequired && <span className="text-xs text-gray-400">(opcional)</span>}
          </div>
          {task.description && <p className="text-xs text-gray-500 mt-0.5">{task.description}</p>}

          {task.status === 'Rejected' && task.reviewComment && (
            <p className="text-xs text-red-600 mt-1 bg-red-50 rounded px-2 py-1">
              Rechazada: {task.reviewComment}
            </p>
          )}

          {canComplete && !alreadyDone && (
            <div className="mt-2">
              {task.type === 'Checklist' && (
                <label className="flex items-center gap-2 text-sm cursor-pointer">
                  <input type="checkbox" checked={boolVal} onChange={e => setBoolVal(e.target.checked)}
                    className="rounded" />
                  Completado
                </label>
              )}
              {task.type === 'Numeric' && (
                <div className="flex items-center gap-2">
                  <input type="number" value={numVal} onChange={e => setNumVal(e.target.value)}
                    className="border rounded px-2 py-1 text-sm w-24" placeholder="0" />
                  {task.numericUnit && <span className="text-xs text-gray-500">{task.numericUnit}</span>}
                </div>
              )}
              {task.type === 'Text' && (
                <textarea value={textVal} onChange={e => setTextVal(e.target.value)}
                  className="border rounded px-2 py-1 text-sm w-full" rows={2} placeholder="Descripción..." />
              )}
            </div>
          )}

          {task.type === 'Photo' && (
            <PhotoUpload
              taskId={task.id}
              visitId={visitId}
              photos={task.photos}
              minPhotos={task.minPhotos}
              disabled={!canComplete || alreadyDone}
            />
          )}

          {canComplete && !alreadyDone && (task.type !== 'Photo' || task.photos.length > 0) && (
            <button
              type="button"
              onClick={() => completeMut.mutate()}
              disabled={completeMut.isPending}
              className="mt-2 text-xs bg-indigo-600 text-white px-3 py-1 rounded hover:bg-indigo-700 disabled:opacity-50"
            >
              {completeMut.isPending ? 'Guardando...' : 'Marcar completada'}
            </button>
          )}

          {canReview && task.status === 'Completed' && (
            <div className="mt-2">
              {!showRejectForm ? (
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => approveMut.mutate()}
                    disabled={approveMut.isPending}
                    className="text-xs bg-green-600 text-white px-3 py-1 rounded hover:bg-green-700 disabled:opacity-50"
                  >
                    {approveMut.isPending ? 'Aprobando...' : 'Aprobar'}
                  </button>
                  <button
                    type="button"
                    onClick={() => setShowRejectForm(true)}
                    className="text-xs bg-red-600 text-white px-3 py-1 rounded hover:bg-red-700"
                  >
                    Rechazar
                  </button>
                </div>
              ) : (
                <div className="flex flex-col gap-1.5">
                  <textarea
                    value={rejectComment}
                    onChange={e => setRejectComment(e.target.value)}
                    className="border rounded px-2 py-1 text-sm w-full"
                    rows={2}
                    placeholder="Motivo del rechazo (requerido)..."
                    autoFocus
                  />
                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={() => rejectMut.mutate()}
                      disabled={!rejectComment.trim() || rejectMut.isPending}
                      className="text-xs bg-red-600 text-white px-3 py-1 rounded hover:bg-red-700 disabled:opacity-50"
                    >
                      {rejectMut.isPending ? 'Rechazando...' : 'Confirmar rechazo'}
                    </button>
                    <button
                      type="button"
                      onClick={() => { setShowRejectForm(false); setRejectComment('') }}
                      className="text-xs text-gray-500 hover:underline"
                    >
                      Cancelar
                    </button>
                  </div>
                </div>
              )}
            </div>
          )}
        </div>

        <span className={clsx('flex items-center gap-1 text-xs px-2 py-0.5 rounded-full shrink-0 font-medium', cfg.className)}>
          {cfg.icon}{cfg.label}
        </span>
      </div>
    </div>
  )
}

interface Props {
  visitId: number
  canComplete: boolean
  canReview?: boolean
}

export default function TaskList({ visitId, canComplete, canReview = false }: Props) {
  const { data: tasks = [], isLoading } = useQuery({
    queryKey: ['visit-tasks', visitId],
    queryFn: () => listVisitTasks(visitId).then(r => r.data),
  })

  if (isLoading) return <p className="text-sm text-gray-400 py-2">Cargando tareas...</p>
  if (tasks.length === 0) return <p className="text-sm text-gray-400 py-2">No hay tareas para esta visita.</p>

  const total = tasks.filter(t => t.isRequired).length
  const done = tasks.filter(t => t.isRequired && (t.status === 'Completed' || t.status === 'Approved')).length

  return (
    <div>
      <p className="text-xs text-gray-500 mb-2">{done}/{total} tareas requeridas completadas</p>
      {tasks.map(t => (
        <TaskRow key={`${t.id}-${t.status}`} task={t} visitId={visitId} canComplete={canComplete} canReview={canReview} />
      ))}
    </div>
  )
}
```

- [ ] **Step 2: Update `TaskList` usage in `VisitsPage.tsx` to pass `canReview`**

In `frontend/src/pages/VisitsPage.tsx`, find the `<TaskList` usage and add the `canReview` prop:

Find:
```tsx
<TaskList
  visitId={selected.id}
  canComplete={canCompleteTask}
/>
```

Replace with:
```tsx
<TaskList
  visitId={selected.id}
  canComplete={canCompleteTask}
  canReview={canManage}
/>
```

- [ ] **Step 3: Build to verify TypeScript compiles cleanly**

```bash
cd frontend
npm run build
```

Expected: No TypeScript errors.

- [ ] **Step 4: Commit**

```bash
git add frontend/src/components/TaskList.tsx frontend/src/pages/VisitsPage.tsx
git commit -m "$(cat <<'EOF'
feat: add Approve/Reject review controls to TaskList

Directors and Supervisors see Approve/Reject buttons on Completed tasks.
Reject opens an inline textarea; comment is required before submitting.
Both mutations also invalidate the pending-review-visits query cache.

Co-Authored-By: Claude Sonnet 4.6 <noreply@anthropic.com>
EOF
)"
```

---

## Task 5: Frontend — ReviewQueuePage

**Files:**
- Create: `frontend/src/pages/ReviewQueuePage.tsx`

- [ ] **Step 1: Create `ReviewQueuePage.tsx`**

Create `frontend/src/pages/ReviewQueuePage.tsx`:

```tsx
import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { getPendingReviewVisits } from '../lib/api'
import TaskList from '../components/TaskList'
import { ChevronDown, ChevronRight, Clock } from 'lucide-react'

export default function ReviewQueuePage() {
  const [expandedId, setExpandedId] = useState<number | null>(null)

  const { data: visits = [], isLoading } = useQuery({
    queryKey: ['pending-review-visits'],
    queryFn: () => getPendingReviewVisits().then(r => r.data),
  })

  const totalTasks = visits.reduce((s, v) => s + v.tasksAwaitingReview, 0)

  return (
    <div className="p-6 max-w-4xl">
      <div className="mb-5">
        <h1 className="text-2xl font-bold text-gray-900">Cola de revisión</h1>
        <p className="text-sm text-gray-500 mt-1">
          {totalTasks === 0
            ? 'No hay tareas pendientes de revisión'
            : `${totalTasks} tarea${totalTasks !== 1 ? 's' : ''} pendiente${totalTasks !== 1 ? 's' : ''} de revisión`}
        </p>
      </div>

      {isLoading && <p className="text-sm text-gray-400">Cargando...</p>}

      {!isLoading && visits.length === 0 && (
        <div className="text-center py-16 text-gray-400">
          <Clock size={40} className="mx-auto mb-3 opacity-30" />
          <p className="text-sm">Todas las tareas han sido revisadas</p>
        </div>
      )}

      <div className="space-y-2">
        {visits.map(v => (
          <div key={v.id} className="bg-white rounded-xl border border-gray-100 overflow-hidden">
            <button
              type="button"
              className="w-full flex items-center justify-between p-4 hover:bg-gray-50 text-left"
              onClick={() => setExpandedId(expandedId === v.id ? null : v.id)}
            >
              <div className="flex items-center gap-3 min-w-0">
                {expandedId === v.id
                  ? <ChevronDown size={16} className="text-gray-400 shrink-0" />
                  : <ChevronRight size={16} className="text-gray-400 shrink-0" />}
                <div className="min-w-0">
                  <p className="text-sm font-semibold text-gray-900 truncate">{v.pdvName}</p>
                  <p className="text-xs text-gray-500">{v.userName} · {v.plannedDate}</p>
                </div>
              </div>
              <span className="ml-4 shrink-0 flex items-center gap-1 text-xs font-medium bg-amber-100 text-amber-700 px-2 py-0.5 rounded-full">
                <Clock size={11} />
                {v.tasksAwaitingReview} pendiente{v.tasksAwaitingReview !== 1 ? 's' : ''}
              </span>
            </button>

            {expandedId === v.id && (
              <div className="px-4 pb-4 border-t pt-3">
                <TaskList visitId={v.id} canComplete={false} canReview={true} />
              </div>
            )}
          </div>
        ))}
      </div>
    </div>
  )
}
```

- [ ] **Step 2: Build to verify TypeScript compiles cleanly**

```bash
cd frontend
npm run build
```

Expected: No errors.

- [ ] **Step 3: Commit**

```bash
git add frontend/src/pages/ReviewQueuePage.tsx
git commit -m "$(cat <<'EOF'
feat: add ReviewQueuePage for supervisor task review

Accordion list of visits with pending-review tasks. Expanding a visit
shows TaskList with canReview=true. Approving/rejecting a task removes
it from the queue automatically via query invalidation.

Co-Authored-By: Claude Sonnet 4.6 <noreply@anthropic.com>
EOF
)"
```

---

## Task 6: Frontend — Route Registration + Nav Entry

**Files:**
- Modify: `frontend/src/App.tsx`
- Modify: `frontend/src/components/Layout.tsx`

- [ ] **Step 1: Add route and import to `App.tsx`**

In `frontend/src/App.tsx`:

Add import after the existing page imports (e.g., after `import ItinerariesPage`):
```tsx
import ReviewQueuePage from './pages/ReviewQueuePage'
```

Add route inside `<Routes>` after the coverage route:
```tsx
<Route path="/review-queue" element={<RequireTenant><Layout><ReviewQueuePage /></Layout></RequireTenant>} />
```

- [ ] **Step 2: Add nav entry to `Layout.tsx`**

In `frontend/src/components/Layout.tsx`:

Add `ListChecks` to the lucide-react import:
```tsx
import {
  LayoutDashboard, Store, Users, Package, MapPin, ClipboardList,
  Target, Bell, Settings, Zap, LogOut, ChevronDown, Activity, Radio, BarChart2, CalendarClock,
  ListChecks,
} from 'lucide-react'
```

In the `NAV` array, add after the Cobertura entry:
```tsx
{ label: 'Cola de revisión', icon: ListChecks, to: '/review-queue', roles: ['Director', 'Supervisor'] },
```

- [ ] **Step 3: Build to verify TypeScript compiles cleanly**

```bash
cd frontend
npm run build
```

Expected: No errors. Bundle produced.

- [ ] **Step 4: Commit**

```bash
git add frontend/src/App.tsx frontend/src/components/Layout.tsx
git commit -m "$(cat <<'EOF'
feat: register /review-queue route and add nav entry

Cola de revisión nav link visible to Director and Supervisor only.
Route renders ReviewQueuePage within the standard Layout shell.

Co-Authored-By: Claude Sonnet 4.6 <noreply@anthropic.com>
EOF
)"
```

---

## Final Verification

- [ ] **Run all backend tests**

```bash
cd backend
dotnet test tests/wonderd3v.UnitTests
dotnet test tests/wonderd3v.FunctionalTests
```

Expected: All pass, 0 failures.

- [ ] **Run frontend lint + build**

```bash
cd frontend
npm run build && npm run lint
```

Expected: No errors.

- [ ] **Manual end-to-end smoke test**

Start the stack:
```bash
# Terminal 1
docker compose up

# Terminal 2
cd backend && dotnet run --project src/wonderd3v.Web --launch-profile http

# Terminal 3
cd frontend && npm run dev
```

Then at http://localhost:5173:

1. Login as `ana.rodriguez / 123456` (Mercaderista).
   - Verify "Cola de revisión" does NOT appear in the sidebar nav.
   - Open **Visitas** → find an InProgress visit → Tareas tab → complete a Checklist task → confirm status flips to Completada. Verify no Approve/Reject buttons are shown for Ana.

2. Login as `admin / 123456` (Director).
   - Verify "Cola de revisión" appears in the sidebar.
   - Open **Visitas** → find the same visit → Tareas tab → confirm Completada task shows Aprobar and Rechazar buttons.
   - Click **Aprobar** → status flips to Aprobada (green pill).

3. Open **Cola de revisión** — confirm the visit no longer appears (task was approved, no Completed tasks remain).

4. Complete another task as Ana, then login as admin and navigate to **Cola de revisión** → expand the visit row → click **Rechazar** → enter a comment → confirm task shows Rechazada with the red comment banner.

5. Login as Ana again → open the same visit Tareas tab → confirm the rejection comment is visible in red → complete the task again → status returns to Completada (confirm the re-completion cleared ReviewedAt/ReviewComment from the previous rejection).
