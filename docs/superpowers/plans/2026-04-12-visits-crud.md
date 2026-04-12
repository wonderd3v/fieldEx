# Visits CRUD Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add Update and Cancel endpoints to the Visits backend, restrict Create to Director/Supervisor, and build the Create/Edit/Cancel UI with a detail panel in VisitsPage.tsx.

**Architecture:** Backend adds `Cancelled` to `VisitStatus`, restricts `CreateVisitEndpoint` to Director+Supervisor, and appends `UpdateVisitEndpoint` and `CancelVisitEndpoint` to `VisitEndpoints.cs`. Frontend adds two api.ts functions and rewires `VisitsPage.tsx` with a flex layout, inline form, mutations, and a right-side detail panel — following the same patterns as `PdvsPage.tsx`.

**Tech Stack:** .NET 9, FastEndpoints, EF Core 9, Npgsql, xUnit, Shouldly, `CustomWebApplicationFactory` (backend); React 19, TypeScript, TanStack Query, Tailwind CSS v4 (frontend).

---

## File Map

| Action | File |
|--------|------|
| Modify | `backend/src/wonderd3v.Core/FieldExAggregate/Visit.cs` |
| Modify | `backend/src/wonderd3v.Web/FieldEx/Visits/VisitEndpoints.cs` |
| Create | `backend/tests/wonderd3v.FunctionalTests/ApiEndpoints/FieldEx/VisitEndpointTests.cs` |
| Modify | `frontend/src/lib/api.ts` |
| Modify | `frontend/src/pages/VisitsPage.tsx` |

---

## Task 1: Backend — Cancelled status + Update + Cancel endpoints

**Files:**
- Modify: `backend/src/wonderd3v.Core/FieldExAggregate/Visit.cs`
- Modify: `backend/src/wonderd3v.Web/FieldEx/Visits/VisitEndpoints.cs`
- Create: `backend/tests/wonderd3v.FunctionalTests/ApiEndpoints/FieldEx/VisitEndpointTests.cs`

### Step 1: Add Cancelled to VisitStatus enum

In `backend/src/wonderd3v.Core/FieldExAggregate/Visit.cs` line 3, replace:

```csharp
public enum VisitStatus { Scheduled, InProgress, Completed, Justified, Missed }
```

With:

```csharp
public enum VisitStatus { Scheduled, InProgress, Completed, Justified, Missed, Cancelled }
```

`Status` is stored as `integer` in PostgreSQL — appending `Cancelled` at index 5 does not affect existing data. No migration needed.

### Step 2: Create the functional test file

Create `backend/tests/wonderd3v.FunctionalTests/ApiEndpoints/FieldEx/VisitEndpointTests.cs`:

```csharp
using System.Net;
using System.Net.Http.Headers;
using System.Net.Http.Json;

namespace wonderd3v.FunctionalTests.ApiEndpoints.FieldEx;

// LoginResponse already defined in CoverageEndpointTests.cs — do not redefine.

public record CreateVisitPayload(int UserId, int PointOfSaleId, string PlannedDate);
public record UpdateVisitPayload(int UserId, int PointOfSaleId, string PlannedDate);
public record VisitTestDto(
  int Id, int UserId, string UserName, int PointOfSaleId,
  string PdvName, string PdvAddress, string PlannedDate, string Status,
  string? CheckInAt, string? CheckOutAt, int? Score, string? Notes
);

[Collection("Sequential")]
public class VisitEndpointTests(CustomWebApplicationFactory<Program> factory)
  : IClassFixture<CustomWebApplicationFactory<Program>>
{
  private readonly HttpClient _client = factory.CreateClient();

  private async Task AuthenticateAsync(string username = "admin")
  {
    var response = await _client.PostAsJsonAsync("/api/fieldex/auth/login",
      new { username, password = "123456" });
    response.EnsureSuccessStatusCode();
    var login = await response.Content.ReadFromJsonAsync<LoginResponse>();
    _client.DefaultRequestHeaders.Authorization =
      new AuthenticationHeaderValue("Bearer", login!.AccessToken);
  }

  private async Task<VisitTestDto> CreateScheduledVisitAsync()
  {
    var today = DateOnly.FromDateTime(DateTime.Today).ToString("yyyy-MM-dd");
    var payload = new CreateVisitPayload(UserId: 3, PointOfSaleId: 1, PlannedDate: today);
    var response = await _client.PostAsJsonAsync("/api/fieldex/visits", payload);
    response.StatusCode.ShouldBe(HttpStatusCode.Created);
    var visit = await response.Content.ReadFromJsonAsync<VisitTestDto>();
    visit.ShouldNotBeNull();
    return visit;
  }

  // ─── Update ─────────────────────────────────────────────────────────────────

  [Fact]
  public async Task UpdateVisit_ReturnsOk_AndUpdatesFields()
  {
    await AuthenticateAsync();
    var visit = await CreateScheduledVisitAsync();
    var tomorrow = DateOnly.FromDateTime(DateTime.Today.AddDays(1)).ToString("yyyy-MM-dd");

    var payload = new UpdateVisitPayload(UserId: 4, PointOfSaleId: 2, PlannedDate: tomorrow);
    var response = await _client.PutAsJsonAsync($"/api/fieldex/visits/{visit.Id}", payload);

    response.StatusCode.ShouldBe(HttpStatusCode.OK);
    var updated = await response.Content.ReadFromJsonAsync<VisitTestDto>();
    updated.ShouldNotBeNull();
    updated.UserId.ShouldBe(4);
    updated.PointOfSaleId.ShouldBe(2);
    updated.PlannedDate.ShouldBe(tomorrow);
  }

  [Fact]
  public async Task UpdateVisit_ReturnsNotFound_ForUnknownId()
  {
    await AuthenticateAsync();

    var today = DateOnly.FromDateTime(DateTime.Today).ToString("yyyy-MM-dd");
    var payload = new UpdateVisitPayload(UserId: 3, PointOfSaleId: 1, PlannedDate: today);
    var response = await _client.PutAsJsonAsync("/api/fieldex/visits/99999", payload);

    response.StatusCode.ShouldBe(HttpStatusCode.NotFound);
  }

  [Fact]
  public async Task UpdateVisit_Returns409_WhenNotScheduled()
  {
    await AuthenticateAsync();
    // Visit id=1 is seeded as Completed
    var today = DateOnly.FromDateTime(DateTime.Today).ToString("yyyy-MM-dd");
    var payload = new UpdateVisitPayload(UserId: 3, PointOfSaleId: 1, PlannedDate: today);

    var response = await _client.PutAsJsonAsync("/api/fieldex/visits/1", payload);

    response.StatusCode.ShouldBe(HttpStatusCode.Conflict);
  }

  [Fact]
  public async Task UpdateVisit_Returns403_WhenPromoter()
  {
    await AuthenticateAsync("ana.rodriguez");

    var today = DateOnly.FromDateTime(DateTime.Today).ToString("yyyy-MM-dd");
    var payload = new UpdateVisitPayload(UserId: 3, PointOfSaleId: 1, PlannedDate: today);
    var response = await _client.PutAsJsonAsync("/api/fieldex/visits/4", payload);

    response.StatusCode.ShouldBe(HttpStatusCode.Forbidden);
  }

  // ─── Cancel ─────────────────────────────────────────────────────────────────

  [Fact]
  public async Task CancelVisit_ReturnsNoContent_AndStatusIsCancelled()
  {
    await AuthenticateAsync();
    var visit = await CreateScheduledVisitAsync();

    var response = await _client.DeleteAsync($"/api/fieldex/visits/{visit.Id}");
    response.StatusCode.ShouldBe(HttpStatusCode.NoContent);

    // Confirm it appears as Cancelled in list
    var today = DateOnly.FromDateTime(DateTime.Today).ToString("yyyy-MM-dd");
    var list = await _client.GetFromJsonAsync<List<VisitTestDto>>($"/api/fieldex/visits?date={today}");
    list.ShouldNotBeNull();
    var cancelled = list.FirstOrDefault(v => v.Id == visit.Id);
    cancelled.ShouldNotBeNull();
    cancelled.Status.ShouldBe("Cancelled");
  }

  [Fact]
  public async Task CancelVisit_ReturnsNotFound_ForUnknownId()
  {
    await AuthenticateAsync();

    var response = await _client.DeleteAsync("/api/fieldex/visits/99999");

    response.StatusCode.ShouldBe(HttpStatusCode.NotFound);
  }

  [Fact]
  public async Task CancelVisit_Returns409_WhenNotScheduled()
  {
    await AuthenticateAsync();
    // Visit id=1 is seeded as Completed

    var response = await _client.DeleteAsync("/api/fieldex/visits/1");

    response.StatusCode.ShouldBe(HttpStatusCode.Conflict);
  }

  [Fact]
  public async Task CancelVisit_Returns403_WhenPromoter()
  {
    await AuthenticateAsync("ana.rodriguez");

    var response = await _client.DeleteAsync("/api/fieldex/visits/4");

    response.StatusCode.ShouldBe(HttpStatusCode.Forbidden);
  }

  // ─── Create role restriction ─────────────────────────────────────────────────

  [Fact]
  public async Task CreateVisit_Returns403_WhenPromoter()
  {
    await AuthenticateAsync("ana.rodriguez");

    var today = DateOnly.FromDateTime(DateTime.Today).ToString("yyyy-MM-dd");
    var payload = new CreateVisitPayload(UserId: 3, PointOfSaleId: 1, PlannedDate: today);
    var response = await _client.PostAsJsonAsync("/api/fieldex/visits", payload);

    response.StatusCode.ShouldBe(HttpStatusCode.Forbidden);
  }
}
```

### Step 3: Build test project — confirm it compiles

```bash
cd /c/Users/El\ Laican/OneDrive/Escritorio/wonderd3v/backend
dotnet build tests/wonderd3v.FunctionalTests
```

Expected: `Build succeeded. 0 Warning(s) 0 Error(s)`. If `LoginResponse` duplicate error appears, check the comment at the top of the file — do not redefine it.

### Step 4: Add role restriction + new endpoints to VisitEndpoints.cs

Replace the full contents of `backend/src/wonderd3v.Web/FieldEx/Visits/VisitEndpoints.cs`:

```csharp
using System.Security.Claims;
using Microsoft.AspNetCore.SignalR;
using wonderd3v.Core.FieldExAggregate;
using wonderd3v.Infrastructure.Data;
using wonderd3v.Web.FieldEx.Monitor;

namespace wonderd3v.Web.FieldEx.Visits;

public record VisitDto(int Id, int UserId, string UserName, int PointOfSaleId, string PdvName, string PdvAddress,
  string PlannedDate, string Status, DateTimeOffset? CheckInAt, DateTimeOffset? CheckOutAt, int? Score, string? Notes);

public record CreateVisitRequest(int UserId, int PointOfSaleId, int? SurveyId, string PlannedDate);
public record UpdateVisitRequest(int UserId, int PointOfSaleId, string PlannedDate);
public record CheckInRequest(double Latitude, double Longitude);
public record CheckOutRequest(double Latitude, double Longitude, string? Notes, int? PerfectStoreScore, List<AnswerDto>? Answers);
public record AnswerDto(int QuestionId, string? TextValue, decimal? NumericValue, bool? BoolValue);

public class ListVisitsEndpoint(AppDbContext db) : EndpointWithoutRequest<List<VisitDto>>
{
  public override void Configure() { Get("/api/fieldex/visits"); Claims("tenantId"); }
  public override async Task HandleAsync(CancellationToken ct)
  {
    var tenantId = int.Parse(User.FindFirst("tenantId")!.Value);
    var role = User.FindFirst(ClaimTypes.Role)?.Value;
    var userId = int.Parse(User.FindFirst(ClaimTypes.NameIdentifier)!.Value);

    var dateStr = Query<string?>("date", isRequired: false);
    var targetDate = dateStr != null ? DateOnly.Parse(dateStr) : DateOnly.FromDateTime(DateTime.Today);

    var query = db.Visits
      .Include(v => v.User)
      .Include(v => v.PointOfSale)
      .Where(v => v.TenantId == tenantId && v.PlannedDate == targetDate);

    if (role == "Promoter") query = query.Where(v => v.UserId == userId);

    var visits = await query.OrderBy(v => v.Status).ThenBy(v => v.PointOfSale!.Name).ToListAsync(ct);

    var result = visits.Select(v => new VisitDto(
      v.Id, v.UserId, v.User?.Name ?? "", v.PointOfSaleId, v.PointOfSale?.Name ?? "", v.PointOfSale?.Address ?? "",
      v.PlannedDate.ToString("yyyy-MM-dd"), v.Status.ToString(), v.CheckInAt, v.CheckOutAt, v.PerfectStoreScore, v.Notes
    )).ToList();
    await SendOkAsync(result, ct);
  }
}

public class CreateVisitEndpoint(AppDbContext db) : Endpoint<CreateVisitRequest, VisitDto>
{
  public override void Configure()
  {
    Post("/api/fieldex/visits");
    Claims("tenantId");
    Roles("Director", "Supervisor");
  }
  public override async Task HandleAsync(CreateVisitRequest req, CancellationToken ct)
  {
    var tenantId = int.Parse(User.FindFirst("tenantId")!.Value);
    var visit = new Visit
    {
      TenantId = tenantId, UserId = req.UserId, PointOfSaleId = req.PointOfSaleId,
      SurveyId = req.SurveyId, PlannedDate = DateOnly.Parse(req.PlannedDate), Status = VisitStatus.Scheduled
    };
    db.Visits.Add(visit);
    await db.SaveChangesAsync(ct);
    var pdv = await db.PointsOfSale.FindAsync([req.PointOfSaleId], ct);
    var user = await db.FieldUsers.FindAsync([req.UserId], ct);
    await SendCreatedAtAsync("/api/fieldex/visits/" + visit.Id,
      new VisitDto(visit.Id, visit.UserId, user?.Name ?? "", visit.PointOfSaleId, pdv?.Name ?? "", pdv?.Address ?? "", req.PlannedDate, "Scheduled", null, null, null, null),
      cancellation: ct);
  }
}

public class UpdateVisitEndpoint(AppDbContext db) : Endpoint<UpdateVisitRequest, VisitDto>
{
  public override void Configure()
  {
    Put("/api/fieldex/visits/{id}");
    Claims("tenantId");
    Roles("Director", "Supervisor");
  }

  public override async Task HandleAsync(UpdateVisitRequest req, CancellationToken ct)
  {
    var tenantId = int.Parse(User.FindFirst("tenantId")!.Value);
    var id = Route<int>("id");

    var visit = await db.Visits.FirstOrDefaultAsync(v => v.Id == id && v.TenantId == tenantId, ct);
    if (visit is null) { await SendNotFoundAsync(ct); return; }
    if (visit.Status != VisitStatus.Scheduled)
    {
      AddError("visit", "Visit is not in Scheduled status.");
      await SendErrorsAsync(409, ct);
      return;
    }

    var pdv = await db.PointsOfSale.FirstOrDefaultAsync(p => p.Id == req.PointOfSaleId && p.TenantId == tenantId, ct);
    if (pdv is null) { await SendErrorsAsync(400, ct); return; }

    var user = await db.FieldUsers.FirstOrDefaultAsync(u => u.Id == req.UserId && u.TenantId == tenantId, ct);
    if (user is null) { await SendErrorsAsync(400, ct); return; }

    visit.UserId = req.UserId;
    visit.PointOfSaleId = req.PointOfSaleId;
    visit.PlannedDate = DateOnly.Parse(req.PlannedDate);
    await db.SaveChangesAsync(ct);

    await SendOkAsync(new VisitDto(
      visit.Id, visit.UserId, user.Name, visit.PointOfSaleId, pdv.Name, pdv.Address,
      visit.PlannedDate.ToString("yyyy-MM-dd"), visit.Status.ToString(),
      visit.CheckInAt, visit.CheckOutAt, visit.PerfectStoreScore, visit.Notes
    ), ct);
  }
}

public class CancelVisitEndpoint(AppDbContext db) : EndpointWithoutRequest
{
  public override void Configure()
  {
    Delete("/api/fieldex/visits/{id}");
    Claims("tenantId");
    Roles("Director", "Supervisor");
  }

  public override async Task HandleAsync(CancellationToken ct)
  {
    var tenantId = int.Parse(User.FindFirst("tenantId")!.Value);
    var id = Route<int>("id");

    var visit = await db.Visits.FirstOrDefaultAsync(v => v.Id == id && v.TenantId == tenantId, ct);
    if (visit is null) { await SendNotFoundAsync(ct); return; }
    if (visit.Status != VisitStatus.Scheduled)
    {
      AddError("visit", "Visit is not in Scheduled status.");
      await SendErrorsAsync(409, ct);
      return;
    }

    visit.Status = VisitStatus.Cancelled;
    await db.SaveChangesAsync(ct);
    await SendNoContentAsync(ct);
  }
}

public class CheckInEndpoint(AppDbContext db, IHubContext<FieldMonitorHub> hub) : Endpoint<CheckInRequest>
{
  public override void Configure() { Post("/api/fieldex/visits/{id}/checkin"); Claims("tenantId"); }
  public override async Task HandleAsync(CheckInRequest req, CancellationToken ct)
  {
    var tenantId = int.Parse(User.FindFirst("tenantId")!.Value);
    var id = Route<int>("id");
    var visit = await db.Visits
      .Include(v => v.User)
      .Include(v => v.PointOfSale)
      .FirstOrDefaultAsync(v => v.Id == id && v.TenantId == tenantId, ct);
    if (visit == null) { await SendNotFoundAsync(ct); return; }

    visit.Status = VisitStatus.InProgress;
    visit.CheckInAt = DateTimeOffset.UtcNow;
    visit.CheckInLatitude = req.Latitude;
    visit.CheckInLongitude = req.Longitude;
    await db.SaveChangesAsync(ct);

    await hub.Clients.All.SendAsync("VisitStatusChanged", new VisitStatusChangedEvent(
      visit.Id, visit.UserId, visit.User?.Name ?? "",
      visit.PointOfSaleId, visit.PointOfSale?.Name ?? "",
      "InProgress", req.Latitude, req.Longitude, DateTimeOffset.UtcNow
    ), ct);

    await SendNoContentAsync(ct);
  }
}

public class CheckOutEndpoint(AppDbContext db, IHubContext<FieldMonitorHub> hub) : Endpoint<CheckOutRequest>
{
  public override void Configure() { Post("/api/fieldex/visits/{id}/checkout"); Claims("tenantId"); }
  public override async Task HandleAsync(CheckOutRequest req, CancellationToken ct)
  {
    var tenantId = int.Parse(User.FindFirst("tenantId")!.Value);
    var id = Route<int>("id");
    var visit = await db.Visits
      .Include(v => v.User)
      .Include(v => v.PointOfSale)
      .FirstOrDefaultAsync(v => v.Id == id && v.TenantId == tenantId, ct);
    if (visit == null) { await SendNotFoundAsync(ct); return; }

    visit.Status = VisitStatus.Completed;
    visit.CheckOutAt = DateTimeOffset.UtcNow;
    visit.CheckOutLatitude = req.Latitude;
    visit.CheckOutLongitude = req.Longitude;
    visit.Notes = req.Notes;
    visit.PerfectStoreScore = req.PerfectStoreScore;

    if (req.Answers != null)
    {
      foreach (var a in req.Answers)
        visit.AddResponse(new SurveyResponse { QuestionId = a.QuestionId, TextValue = a.TextValue, NumericValue = a.NumericValue, BoolValue = a.BoolValue });
    }

    var pdv = await db.PointsOfSale.FindAsync([visit.PointOfSaleId], ct);
    if (pdv != null) pdv.LastVisitAt = DateTimeOffset.UtcNow;

    await db.SaveChangesAsync(ct);

    await hub.Clients.All.SendAsync("VisitStatusChanged", new VisitStatusChangedEvent(
      visit.Id, visit.UserId, visit.User?.Name ?? "",
      visit.PointOfSaleId, visit.PointOfSale?.Name ?? "",
      "Completed", req.Latitude, req.Longitude, DateTimeOffset.UtcNow
    ), ct);

    await SendNoContentAsync(ct);
  }
}
```

### Step 5: Build the full solution — 0 errors, 0 warnings

```bash
cd /c/Users/El\ Laican/OneDrive/Escritorio/wonderd3v/backend
dotnet build wonderd3v.sln
```

Expected:
```
Build succeeded.
    0 Warning(s)
    0 Error(s)
```

If `CS0111` (duplicate type): check that `UpdateVisitRequest` is not already defined elsewhere.
If `CS0117` (Cancelled not a member of VisitStatus): verify the enum was updated in Step 1.

### Step 6: Run Visit functional tests (needs Docker DB running)

```bash
cd /c/Users/El\ Laican/OneDrive/Escritorio/wonderd3v/backend
dotnet test tests/wonderd3v.FunctionalTests --filter "VisitEndpoint" -v normal
```

Expected: All 9 tests pass.

If `UpdateVisit_Returns409_WhenNotScheduled` fails with 404: check that seed visit id=1 exists and has status Completed.
If `CancelVisit_Returns403_WhenPromoter` fails with 401: verify `Roles("Director", "Supervisor")` is in the endpoint's `Configure()`.

### Step 7: Run full test suite — no regressions

```bash
cd /c/Users/El\ Laican/OneDrive/Escritorio/wonderd3v/backend
dotnet test wonderd3v.sln -v minimal
```

Expected: All previously-passing tests still pass.

### Step 8: Commit

```bash
cd /c/Users/El\ Laican/OneDrive/Escritorio/wonderd3v
git add backend/src/wonderd3v.Core/FieldExAggregate/Visit.cs \
        backend/src/wonderd3v.Web/FieldEx/Visits/VisitEndpoints.cs \
        backend/tests/wonderd3v.FunctionalTests/ApiEndpoints/FieldEx/VisitEndpointTests.cs
git commit -m "feat: add Update and Cancel visit endpoints with role restrictions"
```

---

## Task 2: Frontend — add updateVisit and cancelVisit to api.ts

**Files:**
- Modify: `frontend/src/lib/api.ts`

### Step 1: Add updateVisit and cancelVisit

In `frontend/src/lib/api.ts`, find the Visits section:

```typescript
// Visits
export const getVisits = (date?: string) => api.get<Visit[]>('/visits', { params: { date } })
export const createVisit = (data: { userId: number; pointOfSaleId: number; surveyId?: number; plannedDate: string }) =>
  api.post<Visit>('/visits', data)
export const checkIn = (id: number, lat: number, lng: number) =>
  api.post(`/visits/${id}/checkin`, { latitude: lat, longitude: lng })
export const checkOut = (id: number, data: { latitude: number; longitude: number; notes?: string; perfectStoreScore?: number }) =>
  api.post(`/visits/${id}/checkout`, data)
```

Replace with:

```typescript
// Visits
export const getVisits = (date?: string) => api.get<Visit[]>('/visits', { params: { date } })
export const createVisit = (data: { userId: number; pointOfSaleId: number; surveyId?: number; plannedDate: string }) =>
  api.post<Visit>('/visits', data)
export const updateVisit = (id: number, data: { userId: number; pointOfSaleId: number; plannedDate: string }) =>
  api.put<Visit>(`/visits/${id}`, data)
export const cancelVisit = (id: number) => api.delete(`/visits/${id}`)
export const checkIn = (id: number, lat: number, lng: number) =>
  api.post(`/visits/${id}/checkin`, { latitude: lat, longitude: lng })
export const checkOut = (id: number, data: { latitude: number; longitude: number; notes?: string; perfectStoreScore?: number }) =>
  api.post(`/visits/${id}/checkout`, data)
```

### Step 2: TypeScript build check

```bash
cd /c/Users/El\ Laican/OneDrive/Escritorio/wonderd3v/frontend
npm run build
```

Expected: Exit 0, no TypeScript errors.

### Step 3: Commit

```bash
cd /c/Users/El\ Laican/OneDrive/Escritorio/wonderd3v
git add frontend/src/lib/api.ts
git commit -m "feat: add updateVisit and cancelVisit to api.ts"
```

---

## Task 3: Frontend — Detail panel + Create/Edit/Cancel UI in VisitsPage.tsx

**Files:**
- Modify: `frontend/src/pages/VisitsPage.tsx`

### Step 1: Replace the entire file with the new implementation

Replace the full contents of `frontend/src/pages/VisitsPage.tsx`:

```typescript
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { getVisits, getPdvs, getUsers, createVisit, updateVisit, cancelVisit, type Visit, type Pdv, type FieldUser } from '../lib/api'
import { useState } from 'react'
import { MapPin, Clock, CheckCircle, AlertCircle, PlayCircle, Calendar, Search, Star, Plus, Pencil, Trash2, X, ChevronDown, XCircle } from 'lucide-react'
import { clsx } from 'clsx'

const STATUS_CONFIG = {
  Scheduled:  { label: 'Programada',   color: 'bg-gray-100 text-gray-600',    icon: Calendar },
  InProgress: { label: 'En progreso',  color: 'bg-sky-100 text-sky-700',      icon: PlayCircle },
  Completed:  { label: 'Completada',   color: 'bg-emerald-100 text-emerald-700', icon: CheckCircle },
  Justified:  { label: 'Justificada',  color: 'bg-amber-100 text-amber-700',  icon: AlertCircle },
  Missed:     { label: 'No realizada', color: 'bg-red-100 text-red-600',      icon: AlertCircle },
  Cancelled:  { label: 'Cancelada',    color: 'bg-gray-100 text-gray-500',    icon: XCircle },
}

export default function VisitsPage() {
  const today = new Date().toISOString().split('T')[0]
  const [date, setDate] = useState(today)
  const [search, setSearch] = useState('')
  const [statusFilter, setStatusFilter] = useState('')
  const [selected, setSelected] = useState<Visit | null>(null)
  const [showForm, setShowForm] = useState(false)
  const [editing, setEditing] = useState<Visit | null>(null)

  const userRole = (JSON.parse(localStorage.getItem('user') || '{}') as { role?: string }).role ?? ''
  const canManage = userRole === 'Director' || userRole === 'Supervisor'

  const qc = useQueryClient()
  const { data = [], isLoading } = useQuery({
    queryKey: ['visits', date],
    queryFn: () => getVisits(date).then(r => r.data),
  })
  const { data: pdvs = [] } = useQuery({ queryKey: ['pdvs'], queryFn: () => getPdvs().then(r => r.data) })
  const { data: users = [] } = useQuery({ queryKey: ['users'], queryFn: () => getUsers().then(r => r.data) })

  const createMut = useMutation({
    mutationFn: createVisit,
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['visits'] }); setShowForm(false) },
  })
  const updateMut = useMutation({
    mutationFn: ({ id, data }: { id: number; data: { userId: number; pointOfSaleId: number; plannedDate: string } }) =>
      updateVisit(id, data),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['visits'] }); setEditing(null); setSelected(null) },
  })
  const cancelMut = useMutation({
    mutationFn: cancelVisit,
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['visits'] }); setSelected(null) },
  })

  const filtered = data.filter(v => {
    const q = search.toLowerCase()
    return (!q || v.pdvName.toLowerCase().includes(q) || v.userName.toLowerCase().includes(q)) &&
      (!statusFilter || v.status === statusFilter)
  })

  const counts = {
    total: data.length,
    completed: data.filter(v => v.status === 'Completed').length,
    inProgress: data.filter(v => v.status === 'InProgress').length,
    pending: data.filter(v => v.status === 'Scheduled').length,
    missed: data.filter(v => v.status === 'Missed' || v.status === 'Justified').length,
  }

  return (
    <div className="flex h-full">
      {/* Main content */}
      <div className="flex-1 overflow-y-auto p-6 space-y-5">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-2xl font-bold text-gray-900">Visitas</h1>
            <p className="text-gray-500 text-sm">{counts.total} visitas programadas · {counts.completed} completadas</p>
          </div>
          <div className="flex items-center gap-3">
            <input type="date" value={date} onChange={e => setDate(e.target.value)}
              className="px-3 py-2 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500 bg-white" />
            {canManage && (
              <button
                onClick={() => { setShowForm(true); setEditing(null) }}
                className="flex items-center gap-2 px-4 py-2.5 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl text-sm font-semibold transition shadow-lg shadow-indigo-200"
              >
                <Plus size={16} /> Nueva visita
              </button>
            )}
          </div>
        </div>

        {/* Inline Create/Edit form */}
        {(showForm || editing) && (
          <VisitForm
            key={editing ? `edit-${editing.id}` : 'create'}
            visit={editing}
            users={users}
            pdvs={pdvs}
            onSubmit={(data) => {
              if (editing) updateMut.mutate({ id: editing.id, data })
              else createMut.mutate(data)
            }}
            onCancel={() => { setShowForm(false); setEditing(null) }}
            loading={createMut.isPending || updateMut.isPending}
          />
        )}

        {/* Status pills */}
        <div className="flex gap-3 flex-wrap">
          {[
            { key: '', label: `Todas (${counts.total})` },
            { key: 'Completed', label: `Completadas (${counts.completed})` },
            { key: 'InProgress', label: `En progreso (${counts.inProgress})` },
            { key: 'Scheduled', label: `Pendientes (${counts.pending})` },
            { key: 'Missed', label: `No realizadas (${counts.missed})` },
          ].map(({ key, label }) => (
            <button key={key} onClick={() => setStatusFilter(key)}
              className={clsx('px-3 py-1.5 rounded-full text-xs font-medium transition',
                statusFilter === key ? 'bg-indigo-600 text-white' : 'bg-white border border-gray-200 text-gray-600 hover:bg-gray-50')}>
              {label}
            </button>
          ))}
        </div>

        <div className="relative">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" size={16} />
          <input type="text" placeholder="Buscar por PDV o promotor..."
            value={search} onChange={e => setSearch(e.target.value)}
            className="w-full pl-9 pr-4 py-2.5 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500 bg-white max-w-md" />
        </div>

        {isLoading ? (
          <div className="space-y-3">
            {[...Array(5)].map((_, i) => <div key={i} className="h-20 bg-gray-100 rounded-xl animate-pulse" />)}
          </div>
        ) : (
          <div className="space-y-2">
            {filtered.map(visit => (
              <VisitRow
                key={visit.id}
                visit={visit}
                isSelected={selected?.id === visit.id}
                onClick={() => setSelected(selected?.id === visit.id ? null : visit)}
              />
            ))}
            {filtered.length === 0 && (
              <div className="text-center py-16 text-gray-400">
                <MapPin size={40} className="mx-auto mb-3 opacity-30" />
                <p>No hay visitas para esta fecha</p>
              </div>
            )}
          </div>
        )}
      </div>

      {/* Detail panel */}
      {selected && (
        <div className="w-80 border-l bg-white p-6 overflow-y-auto flex-shrink-0">
          <div className="flex items-start justify-between mb-4">
            <div>
              <h2 className="font-bold text-gray-900 text-lg leading-tight">{selected.pdvName}</h2>
              <p className="text-sm text-gray-500 mt-0.5">{selected.pdvAddress}</p>
            </div>
          </div>

          <div className="space-y-4">
            <DetailRow label="Promotor" value={selected.userName} />
            <DetailRow label="Fecha planificada" value={selected.plannedDate} />
            <div>
              <p className="text-xs font-medium text-gray-400 uppercase tracking-wide">Estado</p>
              <span className={clsx('inline-flex items-center gap-1 text-xs px-2.5 py-1 rounded-full font-medium mt-0.5',
                STATUS_CONFIG[selected.status as keyof typeof STATUS_CONFIG]?.color ?? 'bg-gray-100 text-gray-600')}>
                {STATUS_CONFIG[selected.status as keyof typeof STATUS_CONFIG]?.label ?? selected.status}
              </span>
            </div>
            {selected.checkInAt && (
              <DetailRow label="Check-in" value={new Date(selected.checkInAt).toLocaleTimeString('es-DO', { hour: '2-digit', minute: '2-digit' })} />
            )}
            {selected.checkOutAt && (
              <DetailRow label="Check-out" value={new Date(selected.checkOutAt).toLocaleTimeString('es-DO', { hour: '2-digit', minute: '2-digit' })} />
            )}
            {selected.checkInAt && selected.checkOutAt && (
              <DetailRow
                label="Duración"
                value={`${Math.round((new Date(selected.checkOutAt).getTime() - new Date(selected.checkInAt).getTime()) / 60000)} min`}
              />
            )}
            {selected.score != null && (
              <div>
                <p className="text-xs font-medium text-gray-400 uppercase tracking-wide">Tienda Perfecta</p>
                <div className="flex items-center gap-1 mt-0.5">
                  <Star size={14} className="text-amber-400 fill-amber-400" />
                  <span className="text-sm font-bold text-gray-900">{selected.score}%</span>
                </div>
              </div>
            )}
            {selected.notes && (
              <div>
                <p className="text-xs font-medium text-gray-400 uppercase tracking-wide">Notas</p>
                <p className="text-sm text-gray-700 mt-0.5 italic">"{selected.notes}"</p>
              </div>
            )}
          </div>

          {canManage && selected.status === 'Scheduled' && (
            <>
              <button
                onClick={() => { setEditing(selected); setShowForm(false) }}
                className="mt-6 w-full py-2.5 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl text-sm font-semibold transition flex items-center justify-center gap-2"
              >
                <Pencil size={14} /> Editar visita
              </button>
              <button
                onClick={() => { if (confirm(`¿Cancelar la visita a "${selected.pdvName}"?`)) cancelMut.mutate(selected.id) }}
                disabled={cancelMut.isPending}
                className="mt-2 w-full py-2.5 bg-red-50 hover:bg-red-100 text-red-600 rounded-xl text-sm font-medium transition disabled:opacity-50 flex items-center justify-center gap-2"
              >
                <Trash2 size={14} /> Cancelar visita
              </button>
            </>
          )}

          <button
            onClick={() => setSelected(null)}
            className="mt-2 w-full py-2.5 bg-gray-100 hover:bg-gray-200 text-gray-700 rounded-xl text-sm font-medium transition"
          >
            Cerrar
          </button>
        </div>
      )}
    </div>
  )
}

function VisitRow({ visit, isSelected, onClick }: { visit: Visit; isSelected: boolean; onClick: () => void }) {
  const sc = STATUS_CONFIG[visit.status as keyof typeof STATUS_CONFIG] ?? STATUS_CONFIG.Scheduled
  const Icon = sc.icon

  const duration = visit.checkInAt && visit.checkOutAt
    ? Math.round((new Date(visit.checkOutAt).getTime() - new Date(visit.checkInAt).getTime()) / 60000)
    : null

  return (
    <button
      onClick={onClick}
      className={clsx(
        'w-full text-left bg-white rounded-xl border p-4 hover:shadow-sm transition',
        isSelected ? 'border-indigo-300 shadow-md shadow-indigo-50' : 'border-gray-100 hover:border-gray-200'
      )}
    >
      <div className="flex items-start gap-4">
        <div className={clsx('w-9 h-9 rounded-xl flex items-center justify-center flex-shrink-0 mt-0.5', sc.color)}>
          <Icon size={18} />
        </div>
        <div className="flex-1 min-w-0">
          <div className="flex items-start justify-between gap-2">
            <div>
              <p className="font-semibold text-gray-900">{visit.pdvName}</p>
              <p className="text-sm text-gray-500 mt-0.5">{visit.pdvAddress}</p>
            </div>
            <span className={clsx('text-xs px-2.5 py-1 rounded-full font-medium flex-shrink-0', sc.color)}>{sc.label}</span>
          </div>
          <div className="flex items-center gap-4 mt-2 flex-wrap">
            <span className="text-xs font-medium text-gray-600">{visit.userName}</span>
            {visit.checkInAt && (
              <div className="flex items-center gap-1 text-xs text-gray-400">
                <Clock size={12} />
                <span>Entrada: {new Date(visit.checkInAt).toLocaleTimeString('es-DO', { hour: '2-digit', minute: '2-digit' })}</span>
              </div>
            )}
            {duration != null && <span className="text-xs text-gray-400">{duration} min</span>}
            {visit.score != null && (
              <div className="flex items-center gap-1 text-xs">
                <Star size={12} className="text-amber-400 fill-amber-400" />
                <span className="font-semibold text-gray-700">{visit.score}%</span>
              </div>
            )}
          </div>
          {visit.notes && <p className="text-xs text-gray-400 mt-1.5 italic">"{visit.notes}"</p>}
        </div>
      </div>
    </button>
  )
}

function DetailRow({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <p className="text-xs font-medium text-gray-400 uppercase tracking-wide">{label}</p>
      <p className="text-sm text-gray-900 mt-0.5">{value}</p>
    </div>
  )
}

// ─── Visit Form ──────────────────────────────────────────────────────────────
function VisitForm({ visit, users, pdvs, onSubmit, onCancel, loading }: {
  visit: Visit | null
  users: FieldUser[]
  pdvs: Pdv[]
  onSubmit: (data: { userId: number; pointOfSaleId: number; plannedDate: string }) => void
  onCancel: () => void
  loading: boolean
}) {
  const [form, setForm] = useState({
    userId: visit?.userId?.toString() ?? '',
    pointOfSaleId: visit?.pointOfSaleId?.toString() ?? '',
    plannedDate: visit?.plannedDate ?? new Date().toISOString().split('T')[0],
  })

  const set = (k: string, v: string) => setForm(f => ({ ...f, [k]: v }))

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    onSubmit({
      userId: Number(form.userId),
      pointOfSaleId: Number(form.pointOfSaleId),
      plannedDate: form.plannedDate,
    })
  }

  const promoters = users.filter(u => u.role === 'Promoter')

  return (
    <form onSubmit={handleSubmit} className="bg-white rounded-xl border border-indigo-200 shadow-sm p-5">
      <div className="flex items-center justify-between mb-4">
        <h3 className="font-bold text-gray-900">{visit ? 'Editar visita' : 'Nueva visita'}</h3>
        <button type="button" onClick={onCancel} className="p-1.5 text-gray-400 hover:text-gray-600 rounded-lg">
          <X size={16} />
        </button>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <div>
          <label className="block text-xs font-medium text-gray-500 mb-1">Promotor *</label>
          <div className="relative">
            <select required value={form.userId} onChange={e => set('userId', e.target.value)}
              className="w-full px-3 py-2 pr-8 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500 appearance-none bg-white">
              <option value="">Seleccionar...</option>
              {promoters.map(u => <option key={u.id} value={u.id}>{u.name}</option>)}
            </select>
            <ChevronDown size={14} className="absolute right-2.5 top-1/2 -translate-y-1/2 text-gray-400 pointer-events-none" />
          </div>
        </div>
        <div>
          <label className="block text-xs font-medium text-gray-500 mb-1">PDV *</label>
          <div className="relative">
            <select required value={form.pointOfSaleId} onChange={e => set('pointOfSaleId', e.target.value)}
              className="w-full px-3 py-2 pr-8 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500 appearance-none bg-white">
              <option value="">Seleccionar...</option>
              {pdvs.map(p => <option key={p.id} value={p.id}>{p.name}</option>)}
            </select>
            <ChevronDown size={14} className="absolute right-2.5 top-1/2 -translate-y-1/2 text-gray-400 pointer-events-none" />
          </div>
        </div>
        <div>
          <label className="block text-xs font-medium text-gray-500 mb-1">Fecha planificada *</label>
          <input required type="date" value={form.plannedDate} onChange={e => set('plannedDate', e.target.value)}
            className="w-full px-3 py-2 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500" />
        </div>
      </div>

      <div className="flex justify-end gap-2 mt-4">
        <button type="button" onClick={onCancel}
          className="px-4 py-2 text-sm font-medium text-gray-700 bg-gray-100 hover:bg-gray-200 rounded-xl transition">
          Cancelar
        </button>
        <button type="submit" disabled={loading}
          className="px-4 py-2 text-sm font-semibold text-white bg-indigo-600 hover:bg-indigo-700 rounded-xl transition disabled:opacity-50">
          {loading ? 'Guardando...' : visit ? 'Guardar cambios' : 'Crear visita'}
        </button>
      </div>
    </form>
  )
}
```

### Step 2: TypeScript build check

```bash
cd /c/Users/El\ Laican/OneDrive/Escritorio/wonderd3v/frontend
npm run build
```

Expected: Exit 0, no errors. Common issues:
- `Property 'pointOfSaleId' does not exist on type 'Visit'` → the `Visit` interface already has `pointOfSaleId: number` at line 96 of api.ts
- `Cannot find name 'XCircle'` → verify XCircle is in the lucide-react import at the top

### Step 3: Commit

```bash
cd /c/Users/El\ Laican/OneDrive/Escritorio/wonderd3v
git add frontend/src/pages/VisitsPage.tsx
git commit -m "feat: add Create/Edit/Cancel UI and detail panel to VisitsPage"
```

---

## Quick Reference

| What | Command |
|------|---------|
| Build backend | `cd backend && dotnet build wonderd3v.sln` |
| Visit tests (needs Docker DB) | `cd backend && dotnet test tests/wonderd3v.FunctionalTests --filter "VisitEndpoint"` |
| All tests | `cd backend && dotnet test wonderd3v.sln` |
| Frontend build | `cd frontend && npm run build` |
| Start DB | `docker compose up db -d` (repo root) |

> **Manual smoke test after Task 3:**
> 1. Start DB + backend + frontend
> 2. Login as `admin` → navigate to Visitas
> 3. Click "Nueva visita" → form appears → select promotor, PDV, date → Crear → visit appears in list
> 4. Click a Scheduled visit → detail panel opens → click "Editar visita" → form pre-fills → save → panel closes, list refreshes
> 5. Click a Scheduled visit → "Cancelar visita" → confirm → status changes to Cancelada
> 6. Login as `ana.rodriguez` (Promoter) → "Nueva visita" button not visible
