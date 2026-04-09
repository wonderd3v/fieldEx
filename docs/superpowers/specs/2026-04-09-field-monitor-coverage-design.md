# Field Monitor, Coverage & Mercaderista Rename — Design Spec

**Date:** 2026-04-09
**Status:** Approved
**Context:** Pre-pitch sprint for FMCG client demo (2–4 weeks). Focus on operational visibility: live field monitoring and PDV coverage gaps. Tienda Perfecta and surveys are out of scope for this sprint.

---

## 1. Scope

| # | Deliverable | Type |
|---|-------------|------|
| 1 | SignalR hub with JWT auth | Backend |
| 2 | Field Monitor page (`/monitor`) | Frontend + Backend |
| 3 | Coverage page (`/coverage`) + query endpoint | Frontend + Backend |
| 4 | "Mercaderista" display rename | Frontend only |

No database schema changes. No new domain entities. No survey or Tienda Perfecta work.

---

## 2. SignalR Hub

### Location
`backend/src/wonderd3v.Web/FieldEx/Monitor/FieldMonitorHub.cs`
Mapped to `/hubs/monitor` in `Program.cs`.

### Authentication
WebSocket connections cannot send `Authorization` headers. JWT is passed as a query string parameter `?access_token=<token>`. The existing JWT bearer middleware is extended in `Program.cs` to read the token from the query string when the request path starts with `/hubs/`:

```csharp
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
```

The hub class has `[Authorize]`. Unauthenticated connections are rejected before any handler runs. RBAC (Director-only vs Supervisor access) is deferred to a later sprint.

### Event: `VisitStatusChanged`
Broadcast to all connected clients when a mercaderista checks in or out. Triggered by injecting `IHubContext<FieldMonitorHub>` into the existing check-in and check-out endpoints.

Payload:
```json
{
  "visitId": 42,
  "userId": 7,
  "userName": "Ana Rodríguez",
  "pdvId": 3,
  "pdvName": "Supermercado Nacional",
  "status": "InProgress",
  "latitude": 18.4861,
  "longitude": -69.9312,
  "timestamp": "2026-04-09T14:32:00Z"
}
```

No hub groups needed at this stage — broadcast to all connected clients.

### Frontend connection
Uses `@microsoft/signalr` npm package. Token sourced from `localStorage`:

```ts
new HubConnectionBuilder()
  .withUrl('/hubs/monitor', { accessTokenFactory: () => localStorage.getItem('token') ?? '' })
  .withAutomaticReconnect()
  .build()
```

---

## 3. Field Monitor Page

**Route:** `/monitor`
**Sidebar:** Visible to Directors and Supervisors.

### Layout
Split view (same pattern as the existing PDVs map toggle):
- **Left sidebar (1/3):** List of all mercaderistas. Each card shows: name, status badge, PDV name if currently checked in, time elapsed since last event.
- **Right panel (2/3):** Leaflet map (already in project) with one colored marker per mercaderista at their last known GPS position. Clicking a marker opens a popup with the same card info.
- **Manual refresh button** in the top bar — triggers a fresh fetch of both underlying endpoints.

### Mercaderista Status Logic
Derived client-side from today's visit data. No new backend field needed.

| Status | Condition |
|--------|-----------|
| `Checked In` | Has a visit with `InProgress` status today |
| `Scheduled` | Has a visit planned today, not yet started |
| `Overdue` | Has a `Scheduled` visit whose `plannedDate` is >30 min past with no check-in |
| `Offline` | No visit activity today |

### Marker Colors
| Status | Color |
|--------|-------|
| Checked In | Emerald (`#10b981`) |
| Scheduled | Sky (`#0ea5e9`) |
| Overdue | Amber (`#f59e0b`) |
| Offline | Gray (`#9ca3af`) |

### Data Flow
1. **On mount:** Fetch today's visits via existing `GET /api/fieldex/visits?date=today` + fetch users via `GET /api/fieldex/users`. Derive status for each mercaderista.
2. **SignalR:** On `VisitStatusChanged` event, update only the affected mercaderista's card and marker in place — no full refetch.
3. **Manual refresh:** Re-fetches both endpoints, rebuilds state from scratch.

Map center defaults to the centroid of the PDV coordinates in the seed data (Santo Domingo area: ~18.48, -69.93).

---

## 4. Coverage Page

**Route:** `/coverage`
**Sidebar:** Visible to Directors and Supervisors.

### Layout
Filter bar on top, sortable table below.

**Filter bar controls:**
- **Threshold** — dropdown: Last 7 days / Last 14 days / Last 30 days / Never visited
- **City/Zone** — dropdown populated from distinct `city` values across PDVs (All, Santo Domingo, Santiago)
- **Mercaderista** — dropdown from users list (All, or a specific person)

**Table columns:** PDV Name, Code, Channel, City, Assigned Mercaderista, Last Visit Date, Days Since Visit, Last Score.

Default sort: days since last visit descending (worst coverage first). "Never visited" PDVs show `—` for date/score and a red badge. They always sort to the top.

### New Backend Endpoint
`GET /api/fieldex/coverage`

Returns PDVs enriched with last completed visit stats. Implementation is a read-only EF Core query (left join PDVs → Visits grouped by PDV), placed in `Infrastructure/Data/Queries/` following the existing query pattern. No new domain model or repository needed.

Response type (array):
```json
{
  "pdvId": 3,
  "pdvName": "Supermercado Nacional",
  "pdvCode": "PDV-003",
  "channel": "Supermarket",
  "city": "Santo Domingo",
  "assignedUserName": "Ana Rodríguez",
  "lastVisitDate": "2026-04-01",
  "daysSinceVisit": 8,
  "lastScore": 82
}
```

`lastVisitDate` and `lastScore` are nullable — null means never visited.

Endpoint file: `backend/src/wonderd3v.Web/FieldEx/Coverage/CoverageEndpoint.cs`
Frontend type and API call added to `frontend/src/lib/api.ts`.

---

## 5. "Mercaderista" Rename

**Scope:** Frontend display labels only. The backend role string (`Promotor`) stored in the database is unchanged — no migration needed.

**Implementation:** Add a single mapping object in `frontend/src/lib/api.ts`:

```ts
export const ROLE_LABELS: Record<string, string> = {
  Director: 'Director',
  Supervisor: 'Supervisor',
  Promotor: 'Mercaderista',
}
```

All pages use `ROLE_LABELS[user.role]` for display instead of `user.role` directly.

**Affected locations:**
- `UsersPage.tsx` — role filter dropdown, role badge on cards, create-user form role selector
- `DashboardPage.tsx` — "Field Team" section labels
- `VisitsPage.tsx` — any role references
- `Monitor` page (new) — status sidebar role labels

---

## 6. Out of Scope (This Sprint)

- Tienda Perfecta scoring engine
- Survey builder / survey responses
- Smart Routes / route optimization
- RBAC on SignalR hub (deferred)
- Mobile app
- Reports & PDF/Excel exports
- Multi-language (es/en/pt)
- Alert inbox / notification center

---

## 7. Implementation Order

1. `ROLE_LABELS` rename (fast, standalone, good warmup)
2. SignalR hub + JWT auth wiring in `Program.cs`
3. Coverage backend endpoint + frontend page
4. Field Monitor page (depends on SignalR being ready)
