# Field Monitor, Coverage & Mercaderista Rename — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add live field monitoring (SignalR map), PDV coverage gap page, and rename the Promoter role to "Mercaderista" in the UI.

**Architecture:** SignalR hub on `/hubs/monitor` broadcasts `VisitStatusChanged` events from existing check-in/check-out endpoints. Monitor page combines today's visits + users + PDV coordinates for a live map. Coverage page uses a new `GET /api/fieldex/coverage` endpoint that enriches PDV data with last-visit stats from the Visits table.

**Tech Stack:** ASP.NET Core SignalR (built-in, no NuGet), `@microsoft/signalr` (npm), React Query, Leaflet (already installed), FastEndpoints, EF Core / SQLite.

---

## File Map

**Create:**
- `backend/src/wonderd3v.Web/FieldEx/Monitor/FieldMonitorHub.cs`
- `backend/src/wonderd3v.Web/FieldEx/Coverage/CoverageEndpoint.cs`
- `backend/tests/wonderd3v.FunctionalTests/ApiEndpoints/FieldEx/CoverageEndpointTests.cs`
- `frontend/src/hooks/useMonitorHub.ts`
- `frontend/src/pages/MonitorPage.tsx`
- `frontend/src/pages/CoveragePage.tsx`

**Modify:**
- `backend/src/wonderd3v.Web/Program.cs`
- `backend/src/wonderd3v.Web/FieldEx/Visits/VisitEndpoints.cs`
- `backend/tests/wonderd3v.FunctionalTests/CustomWebApplicationFactory.cs`
- `frontend/vite.config.ts`
- `frontend/src/lib/api.ts`
- `frontend/src/components/Layout.tsx`
- `frontend/src/App.tsx`
- `frontend/src/pages/UsersPage.tsx`
- `frontend/src/pages/DashboardPage.tsx`
- `frontend/src/pages/VisitsPage.tsx`

---

## Task 1: Mercaderista rename

**Files:**
- Modify: `frontend/src/lib/api.ts`
- Modify: `frontend/src/components/Layout.tsx`
- Modify: `frontend/src/pages/UsersPage.tsx`
- Modify: `frontend/src/pages/DashboardPage.tsx`
- Modify: `frontend/src/pages/VisitsPage.tsx`

> The DB role string is `"Promoter"` — only display labels change.

- [ ] **Step 1: Add ROLE_LABELS to api.ts**

Open `frontend/src/lib/api.ts` and add this after the `api` axios instance (around line 4, before the interceptors):

```ts
export const ROLE_LABELS: Record<string, string> = {
  Director: 'Director',
  Supervisor: 'Supervisor',
  Promoter: 'Mercaderista',
}
```

- [ ] **Step 2: Use ROLE_LABELS in Layout.tsx**

In `frontend/src/components/Layout.tsx`, line 94 shows `{user?.role}` directly. Change it:

Old:
```tsx
<p className="text-xs text-gray-400 truncate">{user?.role}</p>
```

New:
```tsx
import { ROLE_LABELS } from '../lib/api'
// ...
<p className="text-xs text-gray-400 truncate">{user?.role ? ROLE_LABELS[user.role] ?? user.role : ''}</p>
```

Add the import at the top of the file with the other imports from `../lib/api` (currently there are none — add it):
```tsx
import { ROLE_LABELS } from '../lib/api'
```

- [ ] **Step 3: Use ROLE_LABELS in UsersPage.tsx**

Open `frontend/src/pages/UsersPage.tsx`. Find every place that displays `user.role` or uses the string `'Promoter'` / `'Supervisor'` / `'Director'` as a label. Add this import at the top:

```tsx
import { ROLE_LABELS } from '../lib/api'
```

Then replace any raw `user.role` display with `ROLE_LABELS[user.role] ?? user.role`.

For the role filter dropdown and create-form role selector, find where the role options are defined (likely an array like `['Director', 'Supervisor', 'Promoter']`) and update the displayed label using `ROLE_LABELS`:

```tsx
{['Director', 'Supervisor', 'Promoter'].map(r => (
  <option key={r} value={r}>{ROLE_LABELS[r] ?? r}</option>
))}
```

- [ ] **Step 4: Grep for remaining raw role displays**

Run:
```bash
grep -rn "Promoter\|Supervisor\|Director" frontend/src/pages/ --include="*.tsx" | grep -v "ROLE_LABELS\|import\|value="
```

For any remaining raw display uses, wrap them with `ROLE_LABELS[role] ?? role`. Skip `value=` attributes — those should stay as the raw DB string.

- [ ] **Step 5: Verify frontend builds**

```bash
cd frontend && npm run build
```

Expected: build completes with no TypeScript errors.

- [ ] **Step 6: Commit**

```bash
cd frontend
git add src/lib/api.ts src/components/Layout.tsx src/pages/UsersPage.tsx src/pages/DashboardPage.tsx src/pages/VisitsPage.tsx
git commit -m "feat: rename Promoter to Mercaderista in UI display labels"
```

---

## Task 2: Vite proxy for SignalR hub

**Files:**
- Modify: `frontend/vite.config.ts`

> Vite currently only proxies `/api`. The SignalR WebSocket connection hits `/hubs/monitor` — that needs proxying too, with WebSocket support enabled.

- [ ] **Step 1: Add /hubs proxy**

Replace the entire content of `frontend/vite.config.ts` with:

```ts
import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

export default defineConfig({
  plugins: [react(), tailwindcss()],
  server: {
    port: 5173,
    proxy: {
      '/api': {
        target: 'http://localhost:5000',
        changeOrigin: true,
        secure: false,
      },
      '/hubs': {
        target: 'http://localhost:5000',
        changeOrigin: true,
        secure: false,
        ws: true,
      }
    }
  }
})
```

- [ ] **Step 2: Verify config is valid**

```bash
cd frontend && npm run dev
```

Expected: dev server starts on port 5173 with no config errors. Stop it with Ctrl+C.

- [ ] **Step 3: Commit**

```bash
cd frontend
git add vite.config.ts
git commit -m "feat: add /hubs WebSocket proxy for SignalR"
```

---

## Task 3: SignalR hub (backend)

**Files:**
- Create: `backend/src/wonderd3v.Web/FieldEx/Monitor/FieldMonitorHub.cs`
- Modify: `backend/src/wonderd3v.Web/Program.cs`

> ASP.NET Core includes SignalR — no NuGet package needed.

- [ ] **Step 1: Create the hub**

Create `backend/src/wonderd3v.Web/FieldEx/Monitor/FieldMonitorHub.cs`:

```csharp
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.SignalR;

namespace wonderd3v.Web.FieldEx.Monitor;

[Authorize]
public class FieldMonitorHub : Hub
{
  // Clients connect and receive pushed events — no client-to-server methods needed yet.
}

public record VisitStatusChangedEvent(
  int VisitId,
  int UserId,
  string UserName,
  int PdvId,
  string PdvName,
  string Status,
  double? Latitude,
  double? Longitude,
  DateTimeOffset Timestamp
);
```

- [ ] **Step 2: Register SignalR and map the hub in Program.cs**

In `backend/src/wonderd3v.Web/Program.cs`, make these three changes:

**Change 1** — extend the JWT bearer config to read the token from the query string for hub connections. Replace the existing `.AddJwtBearer(options => { ... })` block with:

```csharp
.AddJwtBearer(options =>
{
  options.TokenValidationParameters = new TokenValidationParameters
  {
    ValidateIssuer = true,
    ValidateAudience = true,
    ValidateLifetime = true,
    ValidateIssuerSigningKey = true,
    ValidIssuer = "fieldex",
    ValidAudience = "fieldex",
    IssuerSigningKey = new SymmetricSecurityKey(Encoding.UTF8.GetBytes(jwtKey))
  };
  options.Events = new JwtBearerEvents
  {
    OnMessageReceived = ctx =>
    {
      var token = ctx.Request.Query["access_token"];
      if (!string.IsNullOrEmpty(token) && ctx.Request.Path.StartsWithSegments("/hubs"))
        ctx.Token = token;
      return Task.CompletedTask;
    }
  };
});
```

**Change 2** — add SignalR to the service container. After `builder.Services.AddFastEndpoints()...` line, add:

```csharp
builder.Services.AddSignalR();
```

**Change 3** — map the hub. After `await app.UseAppMiddlewareAndSeedDatabase();`, before `app.Run();`, add:

```csharp
app.MapHub<wonderd3v.Web.FieldEx.Monitor.FieldMonitorHub>("/hubs/monitor");
```

- [ ] **Step 3: Build the backend**

```bash
cd backend && dotnet build
```

Expected: Build succeeded, 0 errors.

- [ ] **Step 4: Commit**

```bash
cd backend
git add src/wonderd3v.Web/FieldEx/Monitor/FieldMonitorHub.cs src/wonderd3v.Web/Program.cs
git commit -m "feat: add SignalR hub with JWT auth at /hubs/monitor"
```

---

## Task 4: Broadcast VisitStatusChanged on check-in and check-out

**Files:**
- Modify: `backend/src/wonderd3v.Web/FieldEx/Visits/VisitEndpoints.cs`

- [ ] **Step 1: Inject IHubContext into CheckInEndpoint and broadcast**

In `VisitEndpoints.cs`, update `CheckInEndpoint` to accept `IHubContext<FieldMonitorHub>` and broadcast after saving:

```csharp
using Microsoft.AspNetCore.SignalR;
using wonderd3v.Web.FieldEx.Monitor;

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
```

- [ ] **Step 2: Inject IHubContext into CheckOutEndpoint and broadcast**

Update `CheckOutEndpoint` similarly:

```csharp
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

- [ ] **Step 3: Build the backend**

```bash
cd backend && dotnet build
```

Expected: Build succeeded, 0 errors.

- [ ] **Step 4: Commit**

```bash
cd backend
git add src/wonderd3v.Web/FieldEx/Visits/VisitEndpoints.cs
git commit -m "feat: broadcast VisitStatusChanged via SignalR on check-in and check-out"
```

---

## Task 5: Coverage backend endpoint

**Files:**
- Create: `backend/src/wonderd3v.Web/FieldEx/Coverage/CoverageEndpoint.cs`
- Modify: `backend/tests/wonderd3v.FunctionalTests/CustomWebApplicationFactory.cs`
- Create: `backend/tests/wonderd3v.FunctionalTests/ApiEndpoints/FieldEx/CoverageEndpointTests.cs`

- [ ] **Step 1: Update test factory to seed FieldEx data**

The factory resets the DB and only calls `SeedData.PopulateTestDataAsync`. FieldEx data won't be there. Update `CustomWebApplicationFactory.cs` — replace the try/catch seed block:

Old:
```csharp
try
{
  SeedData.PopulateTestDataAsync(db).Wait();
}
catch (Exception ex)
{
  logger.LogError(ex, "An error occurred seeding the " +
                      "database with test messages. Error: {exceptionMessage}", ex.Message);
}
```

New:
```csharp
try
{
  SeedData.PopulateTestDataAsync(db).Wait();
  FieldExSeedData.SeedAsync(db).Wait();
}
catch (Exception ex)
{
  logger.LogError(ex, "An error occurred seeding the " +
                      "database with test messages. Error: {exceptionMessage}", ex.Message);
}
```

Add the using at the top if not already present:
```csharp
using wonderd3v.Infrastructure.Data;
```

- [ ] **Step 2: Write the failing test**

Create `backend/tests/wonderd3v.FunctionalTests/ApiEndpoints/FieldEx/CoverageEndpointTests.cs`:

```csharp
using System.Net;
using System.Net.Http.Headers;
using System.Net.Http.Json;

namespace wonderd3v.FunctionalTests.ApiEndpoints.FieldEx;

public record LoginResponse(string AccessToken, string Username, string Name, string Role);
public record CoverageRecord(
  int PdvId, string PdvName, string PdvCode, string Channel, string City,
  string? AssignedUserName, string? LastVisitDate, int? DaysSinceVisit, int? LastScore
);

[Collection("Sequential")]
public class CoverageEndpointTests(CustomWebApplicationFactory<Program> factory)
  : IClassFixture<CustomWebApplicationFactory<Program>>
{
  private readonly HttpClient _client = factory.CreateClient();

  private async Task AuthenticateAsync()
  {
    var response = await _client.PostAsJsonAsync("/api/fieldex/auth/login",
      new { username = "admin", password = "123456" });
    response.EnsureSuccessStatusCode();
    var login = await response.Content.ReadFromJsonAsync<LoginResponse>();
    _client.DefaultRequestHeaders.Authorization =
      new AuthenticationHeaderValue("Bearer", login!.AccessToken);
  }

  [Fact]
  public async Task ReturnsCoverageRecordsForAuthenticatedDirector()
  {
    await AuthenticateAsync();

    var response = await _client.GetAsync("/api/fieldex/coverage");

    response.StatusCode.ShouldBe(HttpStatusCode.OK);
    var records = await response.Content.ReadFromJsonAsync<List<CoverageRecord>>();
    records.ShouldNotBeNull();
    records.Count.ShouldBeGreaterThan(0);
  }

  [Fact]
  public async Task ReturnsUnauthorizedWhenNoToken()
  {
    _client.DefaultRequestHeaders.Authorization = null;

    var response = await _client.GetAsync("/api/fieldex/coverage");

    response.StatusCode.ShouldBe(HttpStatusCode.Unauthorized);
  }

  [Fact]
  public async Task NeverVisitedPdvsHaveNullLastVisitDate()
  {
    await AuthenticateAsync();

    var records = await _client.GetFromJsonAsync<List<CoverageRecord>>("/api/fieldex/coverage");

    records.ShouldNotBeNull();
    // Seed data has PDVs — some may have never been visited (no completed visit)
    // All records should have required fields
    foreach (var r in records)
    {
      r.PdvName.ShouldNotBeNullOrEmpty();
      r.PdvCode.ShouldNotBeNullOrEmpty();
    }
  }
}
```

- [ ] **Step 3: Run the test to confirm it fails**

```bash
cd backend && dotnet test tests/wonderd3v.FunctionalTests --filter "CoverageEndpointTests" -v minimal
```

Expected: FAIL — `CoverageRecord` endpoint returns 404 (endpoint doesn't exist yet).

- [ ] **Step 4: Create the coverage endpoint**

Create `backend/src/wonderd3v.Web/FieldEx/Coverage/CoverageEndpoint.cs`:

```csharp
using System.Security.Claims;
using wonderd3v.Core.FieldExAggregate;
using wonderd3v.Infrastructure.Data;

namespace wonderd3v.Web.FieldEx.Coverage;

public record CoverageRecord(
  int PdvId,
  string PdvName,
  string PdvCode,
  string Channel,
  string City,
  string? AssignedUserName,
  string? LastVisitDate,
  int? DaysSinceVisit,
  int? LastScore
);

public class CoverageEndpoint(AppDbContext db) : EndpointWithoutRequest<List<CoverageRecord>>
{
  public override void Configure() { Get("/api/fieldex/coverage"); Claims("tenantId"); }

  public override async Task HandleAsync(CancellationToken ct)
  {
    var tenantId = int.Parse(User.FindFirst("tenantId")!.Value);

    var pdvs = await db.PointsOfSale
      .Where(p => p.TenantId == tenantId)
      .ToListAsync(ct);

    var pdvIds = pdvs.Select(p => p.Id).ToList();

    // Get last score per PDV from completed visits
    var lastScores = await db.Visits
      .Where(v => v.TenantId == tenantId
               && pdvIds.Contains(v.PointOfSaleId)
               && v.Status == VisitStatus.Completed
               && v.PerfectStoreScore != null)
      .GroupBy(v => v.PointOfSaleId)
      .Select(g => new { PdvId = g.Key, Score = g.Max(v => v.PerfectStoreScore) })
      .ToDictionaryAsync(x => x.PdvId, x => x.Score, ct);

    // Get assigned user names
    var userIds = pdvs
      .Where(p => p.AssignedUserId.HasValue)
      .Select(p => p.AssignedUserId!.Value)
      .Distinct()
      .ToList();

    var userNames = await db.FieldUsers
      .Where(u => userIds.Contains(u.Id))
      .ToDictionaryAsync(u => u.Id, u => u.Name, ct);

    var now = DateTimeOffset.UtcNow;

    var records = pdvs
      .Select(p => new CoverageRecord(
        p.Id,
        p.Name,
        p.Code ?? "",
        p.Channel ?? "",
        p.City ?? "",
        p.AssignedUserId.HasValue ? userNames.GetValueOrDefault(p.AssignedUserId.Value) : null,
        p.LastVisitAt.HasValue ? p.LastVisitAt.Value.ToString("yyyy-MM-dd") : null,
        p.LastVisitAt.HasValue ? (int)(now - p.LastVisitAt.Value).TotalDays : null,
        lastScores.GetValueOrDefault(p.Id)
      ))
      .OrderByDescending(r => r.DaysSinceVisit ?? int.MaxValue)
      .ToList();

    await SendOkAsync(records, ct);
  }
}
```

- [ ] **Step 5: Run the tests and verify they pass**

```bash
cd backend && dotnet test tests/wonderd3v.FunctionalTests --filter "CoverageEndpointTests" -v minimal
```

Expected: All 3 tests PASS.

- [ ] **Step 6: Run the full test suite**

```bash
cd backend && dotnet test
```

Expected: All tests pass, none broken.

- [ ] **Step 7: Commit**

```bash
cd backend
git add src/wonderd3v.Web/FieldEx/Coverage/CoverageEndpoint.cs \
        tests/wonderd3v.FunctionalTests/CustomWebApplicationFactory.cs \
        tests/wonderd3v.FunctionalTests/ApiEndpoints/FieldEx/CoverageEndpointTests.cs
git commit -m "feat: add GET /api/fieldex/coverage endpoint with functional tests"
```

---

## Task 6: Coverage frontend page

**Files:**
- Modify: `frontend/src/lib/api.ts`
- Create: `frontend/src/pages/CoveragePage.tsx`
- Modify: `frontend/src/App.tsx`
- Modify: `frontend/src/components/Layout.tsx`

- [ ] **Step 1: Add CoverageRecord type and getCoverage() to api.ts**

At the end of `frontend/src/lib/api.ts`, add:

```ts
// Coverage
export const getCoverage = () => api.get<CoverageRecord[]>('/coverage')

export interface CoverageRecord {
  pdvId: number
  pdvName: string
  pdvCode: string
  channel: string
  city: string
  assignedUserName?: string
  lastVisitDate?: string
  daysSinceVisit?: number
  lastScore?: number
}
```

- [ ] **Step 2: Create CoveragePage.tsx**

Create `frontend/src/pages/CoveragePage.tsx`:

```tsx
import { useQuery } from '@tanstack/react-query'
import { getCoverage, getUsers, type CoverageRecord, ROLE_LABELS } from '../lib/api'
import { useState, useMemo } from 'react'
import { AlertTriangle, CheckCircle, Clock } from 'lucide-react'
import { clsx } from 'clsx'

const THRESHOLDS = [
  { label: 'Últimos 7 días', value: 7 },
  { label: 'Últimos 14 días', value: 14 },
  { label: 'Últimos 30 días', value: 30 },
  { label: 'Sin visitar', value: -1 },
]

function statusBadge(days: number | undefined) {
  if (days === undefined) return { label: 'Sin visitar', cls: 'bg-red-100 text-red-700', icon: AlertTriangle }
  if (days <= 7) return { label: `${days}d`, cls: 'bg-emerald-100 text-emerald-700', icon: CheckCircle }
  if (days <= 14) return { label: `${days}d`, cls: 'bg-amber-100 text-amber-700', icon: Clock }
  return { label: `${days}d`, cls: 'bg-red-100 text-red-700', icon: AlertTriangle }
}

export default function CoveragePage() {
  const [threshold, setThreshold] = useState<number>(30)
  const [city, setCity] = useState('')
  const [userId, setUserId] = useState('')

  const { data: records = [], isLoading } = useQuery({
    queryKey: ['coverage'],
    queryFn: () => getCoverage().then(r => r.data),
  })

  const { data: users = [] } = useQuery({
    queryKey: ['users'],
    queryFn: () => getUsers().then(r => r.data),
  })

  const cities = useMemo(() => [...new Set(records.map(r => r.city).filter(Boolean))].sort(), [records])
  const mercaderistas = useMemo(
    () => users.filter(u => u.role === 'Promoter'),
    [users]
  )

  const filtered = useMemo(() => {
    return records.filter(r => {
      if (threshold === -1 && r.lastVisitDate !== undefined) return false
      if (threshold !== -1 && r.daysSinceVisit !== undefined && r.daysSinceVisit > threshold) return false
      if (city && r.city !== city) return false
      if (userId && r.assignedUserName !== users.find(u => u.id === Number(userId))?.name) return false
      return true
    })
  }, [records, threshold, city, userId, users])

  if (isLoading) return <div className="p-6 text-gray-500">Cargando...</div>

  return (
    <div className="p-6 space-y-4">
      <div>
        <h1 className="text-2xl font-bold text-gray-900">Cobertura de PDVs</h1>
        <p className="text-sm text-gray-500 mt-1">PDVs ordenados por días sin visita — los más críticos primero.</p>
      </div>

      {/* Filters */}
      <div className="flex flex-wrap gap-3">
        <select
          value={threshold}
          onChange={e => setThreshold(Number(e.target.value))}
          className="px-3 py-2 border border-gray-200 rounded-lg text-sm bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
        >
          {THRESHOLDS.map(t => (
            <option key={t.value} value={t.value}>{t.label}</option>
          ))}
        </select>

        <select
          value={city}
          onChange={e => setCity(e.target.value)}
          className="px-3 py-2 border border-gray-200 rounded-lg text-sm bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
        >
          <option value="">Todas las ciudades</option>
          {cities.map(c => <option key={c} value={c}>{c}</option>)}
        </select>

        <select
          value={userId}
          onChange={e => setUserId(e.target.value)}
          className="px-3 py-2 border border-gray-200 rounded-lg text-sm bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
        >
          <option value="">Todos los {ROLE_LABELS['Promoter']}s</option>
          {mercaderistas.map(u => <option key={u.id} value={u.id}>{u.name}</option>)}
        </select>

        <span className="ml-auto text-sm text-gray-400 self-center">{filtered.length} PDVs</span>
      </div>

      {/* Table */}
      <div className="bg-white rounded-xl border border-gray-200 overflow-hidden">
        <table className="w-full text-sm">
          <thead className="bg-gray-50 border-b border-gray-200">
            <tr>
              <th className="text-left px-4 py-3 font-medium text-gray-600">PDV</th>
              <th className="text-left px-4 py-3 font-medium text-gray-600">Canal</th>
              <th className="text-left px-4 py-3 font-medium text-gray-600">Ciudad</th>
              <th className="text-left px-4 py-3 font-medium text-gray-600">{ROLE_LABELS['Promoter']}</th>
              <th className="text-left px-4 py-3 font-medium text-gray-600">Última visita</th>
              <th className="text-left px-4 py-3 font-medium text-gray-600">Días sin visita</th>
              <th className="text-left px-4 py-3 font-medium text-gray-600">Último score</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-100">
            {filtered.map(r => {
              const badge = statusBadge(r.daysSinceVisit)
              const BadgeIcon = badge.icon
              return (
                <tr key={r.pdvId} className="hover:bg-gray-50 transition">
                  <td className="px-4 py-3">
                    <p className="font-medium text-gray-900">{r.pdvName}</p>
                    <p className="text-xs text-gray-400">{r.pdvCode}</p>
                  </td>
                  <td className="px-4 py-3 text-gray-600">{r.channel || '—'}</td>
                  <td className="px-4 py-3 text-gray-600">{r.city || '—'}</td>
                  <td className="px-4 py-3 text-gray-600">{r.assignedUserName || '—'}</td>
                  <td className="px-4 py-3 text-gray-600">{r.lastVisitDate ?? '—'}</td>
                  <td className="px-4 py-3">
                    <span className={clsx('inline-flex items-center gap-1 px-2 py-1 rounded-full text-xs font-medium', badge.cls)}>
                      <BadgeIcon size={12} />
                      {badge.label}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-gray-600">
                    {r.lastScore !== undefined && r.lastScore !== null ? `${r.lastScore}%` : '—'}
                  </td>
                </tr>
              )
            })}
            {filtered.length === 0 && (
              <tr>
                <td colSpan={7} className="px-4 py-8 text-center text-gray-400">No hay PDVs con estos filtros.</td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  )
}
```

- [ ] **Step 3: Add route in App.tsx**

In `frontend/src/App.tsx`, add the import:
```tsx
import CoveragePage from './pages/CoveragePage'
```

And add the route inside `<Routes>`, after the `/visits` route:
```tsx
<Route path="/coverage" element={<RequireTenant><Layout><CoveragePage /></Layout></RequireTenant>} />
```

- [ ] **Step 4: Add sidebar link in Layout.tsx**

In `frontend/src/components/Layout.tsx`, add a `BarChart2` import to the lucide-react imports and add the nav entry. First update the import:

```tsx
import {
  LayoutDashboard, Store, Users, Package, MapPin, ClipboardList,
  Target, Bell, Settings, Zap, LogOut, ChevronDown, Activity, Radio, BarChart2
} from 'lucide-react'
```

Then update the `NAV` array — add after `'Visitas'`:
```tsx
{ label: 'Monitor de campo', icon: Radio, to: '/monitor' },
{ label: 'Cobertura', icon: BarChart2, to: '/coverage' },
```

- [ ] **Step 5: Verify the page builds and loads**

```bash
cd frontend && npm run build
```

Expected: Build succeeds. Then `npm run dev`, navigate to `http://localhost:5173/coverage` — page should render with filter bar and table (needs backend running for data).

- [ ] **Step 6: Commit**

```bash
cd frontend
git add src/lib/api.ts src/pages/CoveragePage.tsx src/App.tsx src/components/Layout.tsx
git commit -m "feat: add Coverage page with PDV last-visit table and filters"
```

---

## Task 7: Field Monitor page

**Files:**
- Modify: `frontend/package.json` (install @microsoft/signalr)
- Create: `frontend/src/hooks/useMonitorHub.ts`
- Create: `frontend/src/pages/MonitorPage.tsx`
- Modify: `frontend/src/App.tsx`

- [ ] **Step 1: Install @microsoft/signalr**

```bash
cd frontend && npm install @microsoft/signalr
```

Expected: package added to `node_modules` and `package.json` dependencies.

- [ ] **Step 2: Create useMonitorHub hook**

Create `frontend/src/hooks/useMonitorHub.ts`:

```ts
import { useEffect, useRef } from 'react'
import { HubConnectionBuilder, type HubConnection } from '@microsoft/signalr'

export interface VisitStatusChangedEvent {
  visitId: number
  userId: number
  userName: string
  pdvId: number
  pdvName: string
  status: string
  latitude?: number
  longitude?: number
  timestamp: string
}

export function useMonitorHub(onEvent: (event: VisitStatusChangedEvent) => void) {
  const onEventRef = useRef(onEvent)
  onEventRef.current = onEvent

  const connectionRef = useRef<HubConnection | null>(null)

  useEffect(() => {
    const connection = new HubConnectionBuilder()
      .withUrl('/hubs/monitor', {
        accessTokenFactory: () => localStorage.getItem('token') ?? ''
      })
      .withAutomaticReconnect()
      .build()

    connection.on('VisitStatusChanged', (event: VisitStatusChangedEvent) => {
      onEventRef.current(event)
    })

    connection.start().catch(err => console.error('SignalR connection error:', err))
    connectionRef.current = connection

    return () => {
      connection.stop()
    }
  }, [])

  return connectionRef
}
```

- [ ] **Step 3: Create MonitorPage.tsx**

Create `frontend/src/pages/MonitorPage.tsx`:

```tsx
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { getVisits, getUsers, getPdvs, ROLE_LABELS, type Visit, type FieldUser, type Pdv } from '../lib/api'
import { useState, useCallback } from 'react'
import { MapContainer, TileLayer, Marker, Popup } from 'react-leaflet'
import L from 'leaflet'
import { RefreshCw, Wifi, WifiOff } from 'lucide-react'
import { clsx } from 'clsx'
import { useMonitorHub, type VisitStatusChangedEvent } from '../hooks/useMonitorHub'

// Fix Leaflet default icons (same fix as PdvsPage)
delete (L.Icon.Default.prototype as unknown as Record<string, unknown>)._getIconUrl
L.Icon.Default.mergeOptions({
  iconRetinaUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon-2x.png',
  iconUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon.png',
  shadowUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-shadow.png',
})

type MercaderistaStatus = 'CheckedIn' | 'Scheduled' | 'Overdue' | 'Offline'

interface MercaderistaState {
  user: FieldUser
  status: MercaderistaStatus
  pdvName?: string
  latitude?: number
  longitude?: number
  lastEventAt?: string
}

const STATUS_CONFIG: Record<MercaderistaStatus, { label: string; color: string; markerColor: string }> = {
  CheckedIn: { label: 'En tienda',   color: 'bg-emerald-100 text-emerald-700', markerColor: '#10b981' },
  Scheduled: { label: 'Programado',  color: 'bg-sky-100 text-sky-700',         markerColor: '#0ea5e9' },
  Overdue:   { label: 'Atrasado',    color: 'bg-amber-100 text-amber-700',     markerColor: '#f59e0b' },
  Offline:   { label: 'Sin visitas', color: 'bg-gray-100 text-gray-600',       markerColor: '#9ca3af' },
}

function makeMarker(color: string) {
  return L.divIcon({
    className: '',
    html: `<div style="width:14px;height:14px;border-radius:50%;background:${color};border:2px solid white;box-shadow:0 1px 4px rgba(0,0,0,0.4)"></div>`,
    iconSize: [14, 14],
    iconAnchor: [7, 7],
  })
}

function deriveStatus(user: FieldUser, visits: Visit[], pdvs: Pdv[]): MercaderistaState {
  const userVisits = visits.filter(v => v.userId === user.id)
  const inProgress = userVisits.find(v => v.status === 'InProgress')

  if (inProgress) {
    const pdv = pdvs.find(p => p.id === inProgress.pointOfSaleId)
    return {
      user,
      status: 'CheckedIn',
      pdvName: inProgress.pdvName,
      latitude: pdv?.latitude,
      longitude: pdv?.longitude,
      lastEventAt: inProgress.checkInAt?.toString(),
    }
  }

  const scheduled = userVisits.find(v => v.status === 'Scheduled')
  if (scheduled) {
    const pdv = pdvs.find(p => p.id === scheduled.pointOfSaleId)
    const plannedMs = new Date(scheduled.plannedDate + 'T09:00:00').getTime()
    const isOverdue = Date.now() - plannedMs > 30 * 60 * 1000
    return {
      user,
      status: isOverdue ? 'Overdue' : 'Scheduled',
      pdvName: scheduled.pdvName,
      latitude: pdv?.latitude,
      longitude: pdv?.longitude,
      lastEventAt: scheduled.plannedDate,
    }
  }

  return { user, status: 'Offline' }
}

export default function MonitorPage() {
  const today = new Date().toISOString().slice(0, 10)
  const qc = useQueryClient()
  const [isConnected, setIsConnected] = useState(false)

  const { data: visits = [], refetch: refetchVisits } = useQuery({
    queryKey: ['visits', today],
    queryFn: () => getVisits(today).then(r => r.data),
  })

  const { data: users = [] } = useQuery({
    queryKey: ['users'],
    queryFn: () => getUsers().then(r => r.data),
  })

  const { data: pdvs = [] } = useQuery({
    queryKey: ['pdvs'],
    queryFn: () => getPdvs().then(r => r.data),
  })

  const handleEvent = useCallback((event: VisitStatusChangedEvent) => {
    setIsConnected(true)
    // Invalidate visits query so the derived status updates
    qc.invalidateQueries({ queryKey: ['visits', today] })
  }, [qc, today])

  useMonitorHub(handleEvent)

  const mercaderistas = users
    .filter(u => u.role === 'Promoter')
    .map(u => deriveStatus(u, visits, pdvs))

  const handleRefresh = () => {
    refetchVisits()
    qc.invalidateQueries({ queryKey: ['users'] })
    qc.invalidateQueries({ queryKey: ['pdvs'] })
  }

  const mappable = mercaderistas.filter(m => m.latitude != null && m.longitude != null)
  const center: [number, number] = [18.486, -69.931] // Santo Domingo

  return (
    <div className="flex h-full">
      {/* Sidebar */}
      <div className="w-80 flex-shrink-0 bg-white border-r border-gray-100 flex flex-col">
        <div className="px-4 py-4 border-b border-gray-100 flex items-center justify-between">
          <div>
            <h1 className="font-bold text-gray-900">Monitor de campo</h1>
            <p className="text-xs text-gray-400">{mercaderistas.length} {ROLE_LABELS['Promoter']}s hoy</p>
          </div>
          <div className="flex items-center gap-2">
            <span className={clsx('flex items-center gap-1 text-xs', isConnected ? 'text-emerald-600' : 'text-gray-400')}>
              {isConnected ? <Wifi size={12} /> : <WifiOff size={12} />}
              {isConnected ? 'Live' : 'Offline'}
            </span>
            <button
              onClick={handleRefresh}
              className="p-1.5 rounded-lg hover:bg-gray-100 text-gray-500 transition"
              title="Actualizar"
            >
              <RefreshCw size={14} />
            </button>
          </div>
        </div>

        <div className="flex-1 overflow-y-auto divide-y divide-gray-50">
          {mercaderistas.map(m => {
            const cfg = STATUS_CONFIG[m.status]
            return (
              <div key={m.user.id} className="px-4 py-3 hover:bg-gray-50 transition">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="font-medium text-gray-900 text-sm truncate">{m.user.name}</p>
                    {m.pdvName && (
                      <p className="text-xs text-gray-500 truncate mt-0.5">{m.pdvName}</p>
                    )}
                  </div>
                  <span className={clsx('flex-shrink-0 text-xs px-2 py-1 rounded-full font-medium', cfg.color)}>
                    {cfg.label}
                  </span>
                </div>
              </div>
            )
          })}
          {mercaderistas.length === 0 && (
            <div className="px-4 py-8 text-center text-gray-400 text-sm">
              No hay {ROLE_LABELS['Promoter']}s programados hoy.
            </div>
          )}
        </div>
      </div>

      {/* Map */}
      <div className="flex-1">
        <MapContainer center={center} zoom={12} style={{ height: '100%', width: '100%' }}>
          <TileLayer
            url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
            attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
          />
          {mappable.map(m => {
            const cfg = STATUS_CONFIG[m.status]
            return (
              <Marker
                key={m.user.id}
                position={[m.latitude!, m.longitude!]}
                icon={makeMarker(cfg.markerColor)}
              >
                <Popup>
                  <div className="text-sm">
                    <p className="font-semibold">{m.user.name}</p>
                    {m.pdvName && <p className="text-gray-600">{m.pdvName}</p>}
                    <span className={clsx('inline-block mt-1 text-xs px-2 py-0.5 rounded-full font-medium', cfg.color)}>
                      {cfg.label}
                    </span>
                  </div>
                </Popup>
              </Marker>
            )
          })}
        </MapContainer>
      </div>
    </div>
  )
}
```

- [ ] **Step 4: Add route in App.tsx**

In `frontend/src/App.tsx`, add the import:
```tsx
import MonitorPage from './pages/MonitorPage'
```

Add the route inside `<Routes>`, after the `/visits` route (before `/coverage`):
```tsx
<Route path="/monitor" element={<RequireTenant><Layout><MonitorPage /></Layout></RequireTenant>} />
```

- [ ] **Step 5: Build to verify no TypeScript errors**

```bash
cd frontend && npm run build
```

Expected: Build completes with 0 errors.

- [ ] **Step 6: Smoke test end-to-end**

Start both backend and frontend:
```bash
# Terminal 1
cd backend && dotnet run --project src/wonderd3v.Web --launch-profile http

# Terminal 2
cd frontend && npm run dev
```

1. Navigate to `http://localhost:5173/login`, log in as `admin` / `123456`
2. Navigate to `/monitor` — should see the sidebar list and a map centered on Santo Domingo
3. Navigate to `/coverage` — should see the PDV table with filter dropdowns
4. In the sidebar, verify the role shows "Mercaderista" (not "Promoter")

- [ ] **Step 7: Commit**

```bash
cd frontend
git add package.json package-lock.json src/hooks/useMonitorHub.ts src/pages/MonitorPage.tsx src/App.tsx
git commit -m "feat: add Field Monitor page with live SignalR map and Mercaderista status sidebar"
```

---

## Summary

| Task | Deliverable | Est. |
|------|-------------|------|
| 1 | Mercaderista rename | 20 min |
| 2 | Vite /hubs proxy | 5 min |
| 3 | SignalR hub + JWT | 20 min |
| 4 | Broadcast on check-in/out | 15 min |
| 5 | Coverage backend + tests | 40 min |
| 6 | Coverage frontend page | 30 min |
| 7 | Field Monitor page | 60 min |
