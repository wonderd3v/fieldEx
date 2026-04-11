# Goals CRUD Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Activate the Goals CRUD API (List, Create, Update, Delete) by uncommenting and fixing the existing GoalEndpoints.cs, then verifying it with functional tests.

**Architecture:** All logic lives in a single FastEndpoints file. The domain model, DbSet, migration, seed data, and frontend are already complete — no changes needed outside the one backend file. Tests follow the existing `CoverageEndpointTests` pattern using `CustomWebApplicationFactory<Program>` with a real seeded database.

**Tech Stack:** .NET 9, FastEndpoints, EF Core 9, Npgsql, xUnit, Shouldly, `CustomWebApplicationFactory`

---

## File Map

| Action | File |
|--------|------|
| Create | `backend/tests/wonderd3v.FunctionalTests/ApiEndpoints/FieldEx/GoalEndpointTests.cs` |
| Modify | `backend/src/wonderd3v.Web/FieldEx/Goals/GoalEndpoints.cs` |

---

## Task 1: Write failing functional tests for Goals endpoints

**Files:**
- Create: `backend/tests/wonderd3v.FunctionalTests/ApiEndpoints/FieldEx/GoalEndpointTests.cs`

- [ ] **Step 1: Create the test file**

Create `backend/tests/wonderd3v.FunctionalTests/ApiEndpoints/FieldEx/GoalEndpointTests.cs`:

```csharp
using System.Net;
using System.Net.Http.Headers;
using System.Net.Http.Json;

namespace wonderd3v.FunctionalTests.ApiEndpoints.FieldEx;

// LoginResponse is already defined in CoverageEndpointTests.cs (same namespace) — do not redefine it.

public record GoalDto(
  int Id, string Name, string Type, string Period,
  decimal TargetValue, decimal CurrentValue, double ProgressPercent,
  string? AssignedUserName, string StartDate, string EndDate, bool IsActive
);

public record CreateGoalRequest(
  string Name, string Type, string Period,
  decimal TargetValue, int? UserId,
  string StartDate, string EndDate
);

public record UpdateGoalRequest(
  string? Name, decimal? TargetValue, decimal? CurrentValue,
  bool? IsActive, string? EndDate
);

[Collection("Sequential")]
public class GoalEndpointTests(CustomWebApplicationFactory<Program> factory)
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
  public async Task GetGoals_ReturnsSeededGoals_ForAuthenticatedUser()
  {
    await AuthenticateAsync();

    var response = await _client.GetAsync("/api/fieldex/goals");

    response.StatusCode.ShouldBe(HttpStatusCode.OK);
    var goals = await response.Content.ReadFromJsonAsync<List<GoalDto>>();
    goals.ShouldNotBeNull();
    goals.Count.ShouldBeGreaterThan(0);
  }

  [Fact]
  public async Task GetGoals_ReturnsUnauthorized_WhenNoToken()
  {
    _client.DefaultRequestHeaders.Authorization = null;

    var response = await _client.GetAsync("/api/fieldex/goals");

    response.StatusCode.ShouldBe(HttpStatusCode.Unauthorized);
  }

  [Fact]
  public async Task CreateGoal_ReturnsCreated_WithValidPayload()
  {
    await AuthenticateAsync();
    var today = DateOnly.FromDateTime(DateTime.Today);
    var payload = new CreateGoalRequest(
      Name: "Test Coverage Goal",
      Type: "VisitCoverage",
      Period: "Monthly",
      TargetValue: 50,
      UserId: null,
      StartDate: today.ToString("yyyy-MM-dd"),
      EndDate: today.AddMonths(1).ToString("yyyy-MM-dd")
    );

    var response = await _client.PostAsJsonAsync("/api/fieldex/goals", payload);

    response.StatusCode.ShouldBe(HttpStatusCode.Created);
    var created = await response.Content.ReadFromJsonAsync<GoalDto>();
    created.ShouldNotBeNull();
    created.Name.ShouldBe("Test Coverage Goal");
    created.Type.ShouldBe("VisitCoverage");
    created.CurrentValue.ShouldBe(0);
    created.IsActive.ShouldBeTrue();
  }

  [Fact]
  public async Task UpdateGoal_ReturnsOk_AndUpdatesFields()
  {
    await AuthenticateAsync();

    // Use seed goal id=1
    var payload = new UpdateGoalRequest(
      Name: "Cobertura Actualizada",
      TargetValue: 120,
      CurrentValue: null,
      IsActive: null,
      EndDate: null
    );

    var response = await _client.PutAsJsonAsync("/api/fieldex/goals/1", payload);

    response.StatusCode.ShouldBe(HttpStatusCode.OK);
    var updated = await response.Content.ReadFromJsonAsync<GoalDto>();
    updated.ShouldNotBeNull();
    updated.Name.ShouldBe("Cobertura Actualizada");
    updated.TargetValue.ShouldBe(120);
  }

  [Fact]
  public async Task UpdateGoal_ReturnsNotFound_ForUnknownId()
  {
    await AuthenticateAsync();

    var payload = new UpdateGoalRequest(Name: "X", null, null, null, null);

    var response = await _client.PutAsJsonAsync("/api/fieldex/goals/99999", payload);

    response.StatusCode.ShouldBe(HttpStatusCode.NotFound);
  }

  [Fact]
  public async Task DeleteGoal_ReturnsNoContent_AndGoalIsGone()
  {
    await AuthenticateAsync();

    // Create a goal to delete so we don't disturb other tests
    var today = DateOnly.FromDateTime(DateTime.Today);
    var createPayload = new CreateGoalRequest(
      Name: "Goal To Delete",
      Type: "Sales",
      Period: "Weekly",
      TargetValue: 10,
      UserId: null,
      StartDate: today.ToString("yyyy-MM-dd"),
      EndDate: today.AddDays(7).ToString("yyyy-MM-dd")
    );
    var createResponse = await _client.PostAsJsonAsync("/api/fieldex/goals", createPayload);
    createResponse.StatusCode.ShouldBe(HttpStatusCode.Created);
    var created = await createResponse.Content.ReadFromJsonAsync<GoalDto>();
    created.ShouldNotBeNull();

    // Delete it
    var deleteResponse = await _client.DeleteAsync($"/api/fieldex/goals/{created.Id}");
    deleteResponse.StatusCode.ShouldBe(HttpStatusCode.NoContent);

    // Confirm it no longer appears in list
    var goals = await _client.GetFromJsonAsync<List<GoalDto>>("/api/fieldex/goals");
    goals.ShouldNotBeNull();
    goals.ShouldNotContain(g => g.Id == created.Id);
  }

  [Fact]
  public async Task DeleteGoal_ReturnsNotFound_ForUnknownId()
  {
    await AuthenticateAsync();

    var response = await _client.DeleteAsync("/api/fieldex/goals/99999");

    response.StatusCode.ShouldBe(HttpStatusCode.NotFound);
  }
}
```

- [ ] **Step 2: Run tests — confirm they all fail with 404 (endpoints not registered yet)**

```bash
cd backend
dotnet test tests/wonderd3v.FunctionalTests --filter "GoalEndpoint" -v minimal
```

Expected: All goal tests fail. `GetGoals_ReturnsSeededGoals` and `CreateGoal` will get 404 instead of 200/201. `GetGoals_ReturnsUnauthorized` may pass (FastEndpoints returns 401 for unknown routes too) — that's acceptable.

---

## Task 2: Activate and fix GoalEndpoints.cs

**Files:**
- Modify: `backend/src/wonderd3v.Web/FieldEx/Goals/GoalEndpoints.cs`

- [ ] **Step 1: Replace the entire file with uncommented, fixed code**

Replace the full contents of `backend/src/wonderd3v.Web/FieldEx/Goals/GoalEndpoints.cs`:

```csharp
using wonderd3v.Core.FieldExAggregate;
using wonderd3v.Infrastructure.Data;

namespace wonderd3v.Web.FieldEx.Goals;

public record GoalDto(
  int Id, string Name, string Type, string Period,
  decimal TargetValue, decimal CurrentValue, double ProgressPercent,
  string? AssignedUserName, DateOnly StartDate, DateOnly EndDate, bool IsActive
);

public record CreateGoalRequest(
  string Name, GoalType Type, GoalPeriod Period,
  decimal TargetValue, int? UserId,
  DateOnly StartDate, DateOnly EndDate
);

public record UpdateGoalRequest(
  string? Name, decimal? TargetValue, decimal? CurrentValue,
  bool? IsActive, DateOnly? EndDate
);

// ─── LIST ────────────────────────────────────────────────────────────────────
public class ListGoalsEndpoint(AppDbContext db) : EndpointWithoutRequest<List<GoalDto>>
{
  public override void Configure()
  {
    Get("/api/fieldex/goals");
    Claims("tenantId");
  }

  public override async Task HandleAsync(CancellationToken ct)
  {
    var tenantId = int.Parse(User.FindFirst("tenantId")!.Value);

    var goals = await db.Goals
      .Where(g => g.TenantId == tenantId)
      .OrderByDescending(g => g.IsActive)
      .ThenByDescending(g => g.CreatedAt)
      .ToListAsync(ct);

    var userIds = goals.Where(g => g.UserId.HasValue).Select(g => g.UserId!.Value).Distinct().ToList();
    var userMap = await db.FieldUsers
      .Where(u => userIds.Contains(u.Id))
      .Select(u => new { u.Id, u.Name })
      .ToDictionaryAsync(u => u.Id, u => u.Name, ct);

    var dtos = goals.Select(g => new GoalDto(
      g.Id, g.Name, g.Type.ToString(), g.Period.ToString(),
      g.TargetValue, g.CurrentValue, (double)g.ProgressPercent,
      g.UserId.HasValue ? userMap.GetValueOrDefault(g.UserId.Value) : null,
      g.StartDate, g.EndDate, g.IsActive
    )).ToList();

    await SendOkAsync(dtos, ct);
  }
}

// ─── CREATE ──────────────────────────────────────────────────────────────────
public class CreateGoalEndpoint(AppDbContext db) : Endpoint<CreateGoalRequest, GoalDto>
{
  public override void Configure()
  {
    Post("/api/fieldex/goals");
    Claims("tenantId");
  }

  public override async Task HandleAsync(CreateGoalRequest req, CancellationToken ct)
  {
    var tenantId = int.Parse(User.FindFirst("tenantId")!.Value);

    var goal = new Goal
    {
      TenantId = tenantId,
      Name = req.Name,
      Type = req.Type,
      Period = req.Period,
      TargetValue = req.TargetValue,
      CurrentValue = 0,
      UserId = req.UserId,
      StartDate = req.StartDate,
      EndDate = req.EndDate,
      IsActive = true,
    };

    db.Goals.Add(goal);
    await db.SaveChangesAsync(ct);

    string? userName = null;
    if (goal.UserId.HasValue)
      userName = await db.FieldUsers
        .Where(u => u.Id == goal.UserId.Value)
        .Select(u => u.Name)
        .FirstOrDefaultAsync(ct);

    await SendCreatedAtAsync<ListGoalsEndpoint>(null, new GoalDto(
      goal.Id, goal.Name, goal.Type.ToString(), goal.Period.ToString(),
      goal.TargetValue, goal.CurrentValue, 0,
      userName, goal.StartDate, goal.EndDate, goal.IsActive
    ), cancellation: ct);
  }
}

// ─── UPDATE ──────────────────────────────────────────────────────────────────
public class UpdateGoalEndpoint(AppDbContext db) : Endpoint<UpdateGoalRequest, GoalDto>
{
  public override void Configure()
  {
    Put("/api/fieldex/goals/{id}");
    Claims("tenantId");
  }

  public override async Task HandleAsync(UpdateGoalRequest req, CancellationToken ct)
  {
    var tenantId = int.Parse(User.FindFirst("tenantId")!.Value);
    var id = Route<int>("id");
    var goal = await db.Goals.FirstOrDefaultAsync(g => g.Id == id && g.TenantId == tenantId, ct);
    if (goal is null) { await SendNotFoundAsync(ct); return; }

    if (req.Name is not null) goal.Name = req.Name;
    if (req.TargetValue.HasValue) goal.TargetValue = req.TargetValue.Value;
    if (req.CurrentValue.HasValue) goal.CurrentValue = req.CurrentValue.Value;
    if (req.IsActive.HasValue) goal.IsActive = req.IsActive.Value;
    if (req.EndDate.HasValue) goal.EndDate = req.EndDate.Value;

    await db.SaveChangesAsync(ct);

    string? userName = null;
    if (goal.UserId.HasValue)
      userName = await db.FieldUsers
        .Where(u => u.Id == goal.UserId.Value)
        .Select(u => u.Name)
        .FirstOrDefaultAsync(ct);

    await SendOkAsync(new GoalDto(
      goal.Id, goal.Name, goal.Type.ToString(), goal.Period.ToString(),
      goal.TargetValue, goal.CurrentValue, (double)goal.ProgressPercent,
      userName, goal.StartDate, goal.EndDate, goal.IsActive
    ), ct);
  }
}

// ─── DELETE ──────────────────────────────────────────────────────────────────
public class DeleteGoalEndpoint(AppDbContext db) : EndpointWithoutRequest
{
  public override void Configure()
  {
    Delete("/api/fieldex/goals/{id}");
    Claims("tenantId");
  }

  public override async Task HandleAsync(CancellationToken ct)
  {
    var tenantId = int.Parse(User.FindFirst("tenantId")!.Value);
    var id = Route<int>("id");
    var goal = await db.Goals.FirstOrDefaultAsync(g => g.Id == id && g.TenantId == tenantId, ct);
    if (goal is null) { await SendNotFoundAsync(ct); return; }

    db.Goals.Remove(goal);
    await db.SaveChangesAsync(ct);
    await SendNoContentAsync(ct);
  }
}
```

- [ ] **Step 2: Build the solution — verify 0 errors, 0 warnings**

```bash
cd backend
dotnet build wonderd3v.sln
```

Expected output ends with:
```
Build succeeded.
    0 Warning(s)
    0 Error(s)
```

If you see `CS0246` (type not found) check the `using` directives at the top of the file.
If you see `CS8602` (null dereference) it means a nullable reference wasn't handled — check the `User.FindFirst("tenantId")!.Value` calls.

- [ ] **Step 3: Run goal functional tests — all should pass**

```bash
cd backend
dotnet test tests/wonderd3v.FunctionalTests --filter "GoalEndpoint" -v normal
```

Expected: 7 tests pass. If `UpdateGoal_ReturnsOk` or `DeleteGoal_ReturnsNoContent` fail with 404, the seed data IDs shifted — inspect which IDs are seeded by checking `FieldExSeedData.cs` (goals are seeded with explicit `Id = 1, 2, 3`).

- [ ] **Step 4: Run full test suite — confirm nothing regressed**

```bash
cd backend
dotnet test wonderd3v.sln -v minimal
```

Expected: All previously-passing tests still pass.

- [ ] **Step 5: Commit**

```bash
cd backend
git add src/wonderd3v.Web/FieldEx/Goals/GoalEndpoints.cs \
        tests/wonderd3v.FunctionalTests/ApiEndpoints/FieldEx/GoalEndpointTests.cs
git commit -m "feat: activate Goals CRUD endpoints (list, create, update, delete)"
```

---

## Quick Reference

| What | Command |
|------|---------|
| Build only | `cd backend && dotnet build wonderd3v.sln` |
| Goals tests only | `cd backend && dotnet test tests/wonderd3v.FunctionalTests --filter "GoalEndpoint"` |
| All tests | `cd backend && dotnet test wonderd3v.sln` |
| Start API locally (needs Docker DB) | `cd backend && dotnet run --project src/wonderd3v.Web --launch-profile http` |
| Start DB | `docker compose up db -d` (from repo root) |

> **Note:** Functional tests connect to the real PostgreSQL database using `appsettings.Development.json`. Docker Compose must be running (`docker compose up db -d`) before running functional tests.
