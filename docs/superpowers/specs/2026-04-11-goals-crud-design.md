# Goals CRUD — Design Spec

**Date:** 2026-04-11
**Feature:** Goals CRUD (List, Create, Update, Delete)
**Status:** Approved

---

## Context

FieldEx tracks business objectives (metas) such as visit coverage, perfect store scores, product presence, and sales targets. Goals can be assigned to the whole team or to a specific promoter, and have a defined period and date range.

The domain model, database table, seed data, and frontend UI are already fully implemented. The backend endpoints exist in `GoalEndpoints.cs` but are entirely commented out. This spec covers uncommenting and fixing that code.

---

## API Contract

All routes are tenant-scoped via JWT claim `tenantId`. Role: any authenticated user.

| Method | Route | Description |
|---|---|---|
| GET | `/api/fieldex/goals` | List all goals for the tenant |
| POST | `/api/fieldex/goals` | Create a new goal |
| PUT | `/api/fieldex/goals/{id}` | Update a goal's mutable fields |
| DELETE | `/api/fieldex/goals/{id}` | Hard delete a goal |

### GET /api/fieldex/goals

Returns all goals for the tenant ordered by `IsActive DESC, CreatedAt DESC`. Resolves `UserId` → `AssignedUserName` via a join on `FieldUsers`.

**Response 200:** `List<GoalDto>`

```json
[
  {
    "id": 1,
    "name": "Cobertura de Visitas Mensual",
    "type": "VisitCoverage",
    "period": "Monthly",
    "targetValue": 100,
    "currentValue": 68,
    "progressPercent": 68.0,
    "assignedUserName": null,
    "startDate": "2026-04-01",
    "endDate": "2026-04-30",
    "isActive": true
  }
]
```

### POST /api/fieldex/goals

Creates a goal. `currentValue` defaults to 0. `isActive` defaults to `true`.

**Request body:**
```json
{
  "name": "string (required)",
  "type": "VisitCoverage | PerfectStore | ProductPresence | Sales (required)",
  "period": "Daily | Weekly | Monthly (required)",
  "targetValue": "decimal > 0 (required)",
  "userId": "int? (optional — null = team-wide goal)",
  "startDate": "DateOnly (required)",
  "endDate": "DateOnly (required)"
}
```

**Response 201:** `GoalDto` (location header → GET /api/fieldex/goals)

### PUT /api/fieldex/goals/{id}

Partial update — only mutable fields. `type`, `period`, `userId`, `startDate` are immutable after creation (match UI behavior where those fields are disabled on edit).

**Request body:**
```json
{
  "name": "string?",
  "targetValue": "decimal?",
  "currentValue": "decimal?",
  "isActive": "bool?",
  "endDate": "DateOnly?"
}
```

**Response 200:** `GoalDto`
**Response 404:** goal not found or belongs to another tenant

### DELETE /api/fieldex/goals/{id}

Hard delete.

**Response 204:** no content
**Response 404:** goal not found or belongs to another tenant

---

## Domain Model (existing — no changes)

```csharp
public enum GoalType { VisitCoverage, PerfectStore, ProductPresence, Sales }
public enum GoalPeriod { Daily, Weekly, Monthly }

public class Goal : EntityBase, IAggregateRoot
{
  public int TenantId { get; set; }
  public string Name { get; set; }
  public GoalType Type { get; set; }
  public GoalPeriod Period { get; set; }
  public decimal TargetValue { get; set; }
  public decimal CurrentValue { get; set; }
  public int? UserId { get; set; }
  public DateOnly StartDate { get; set; }
  public DateOnly EndDate { get; set; }
  public bool IsActive { get; set; } = true;
  public DateTimeOffset CreatedAt { get; set; }
  public decimal ProgressPercent => TargetValue > 0 ? Math.Min(100, (CurrentValue / TargetValue) * 100) : 0;
}
```

---

## Implementation Scope

### Included

- Uncomment all 4 endpoints in `GoalEndpoints.cs`
- Fix `UpdateGoalRequest`: replace the `UpdateGoalRequest2 : UpdateGoalRequest` class-inherits-record pattern with a flat `record UpdateGoalRequest(...)` and use `Route<int>("id")` in the handler — consistent with `UpdatePdvEndpoint`
- Verify `dotnet build` passes with 0 warnings (project has `TreatWarningsAsErrors=true`)

### Not Included

- Validation (e.g., `endDate > startDate`) — deferred
- Role-based restrictions on create/delete — deferred
- Auto-calculation of `currentValue` from visit data — deferred (manual update for now)
- Pagination — not needed for MVP scale

---

## Files Changed

| Action | File |
|---|---|
| Modify | `backend/src/wonderd3v.Web/FieldEx/Goals/GoalEndpoints.cs` |

No migrations, no frontend changes, no other backend files.

---

## Architectural Decision

**Decision:** Keep hard delete (not soft delete) for Goals.
**Context:** Goals are period-bound (they expire naturally). Soft delete would require filtering on every query. The `IsActive` flag already handles "deactivate without losing data" — delete is a true removal.
**Alternatives:** Soft delete with `DeletedAt` column.
**Consequences:** Deleted goals are gone permanently. Acceptable for MVP — no audit trail requirement yet.
