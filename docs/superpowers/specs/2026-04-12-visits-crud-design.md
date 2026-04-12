# Visits CRUD — Design Spec

**Date:** 2026-04-12
**Feature:** Visits CRUD (Create + Edit + Cancel frontend, Update + Cancel backend, role restrictions)
**Status:** Approved

---

## Context

The Visits resource already has LIST, CREATE, CHECK-IN, and CHECK-OUT endpoints on the backend. The frontend shows a read-only list filtered by date. This spec adds the missing UPDATE and CANCEL backend endpoints, wires up the Create/Edit/Cancel flows on the frontend, and adds a detail panel for each visit.

Check-in and check-out remain mobile-only — no web UI changes for those actions.

---

## Backend

### Role restriction on existing CreateVisitEndpoint

Add `Roles("Director", "Supervisor")` to `CreateVisitEndpoint.Configure()`. No logic change.

### PUT /api/fieldex/visits/{id}

| Field | Value |
|---|---|
| Route | `PUT /api/fieldex/visits/{id}` |
| Auth | JWT claim `tenantId` required |
| Roles | Director, Supervisor |
| Tenant isolation | `v.TenantId == tenantId` |
| Guard | Returns 409 if `visit.Status != Scheduled` |
| Response 200 | Updated `VisitDto` |
| Response 404 | Visit not found or belongs to another tenant |
| Response 409 | Visit is not in Scheduled status |

**Request body:**
```json
{
  "userId": "int (required)",
  "pointOfSaleId": "int (required)",
  "plannedDate": "string yyyy-MM-dd (required)"
}
```

### DELETE /api/fieldex/visits/{id}

Soft cancel — sets `Status = Cancelled`. No hard delete.

| Field | Value |
|---|---|
| Route | `DELETE /api/fieldex/visits/{id}` |
| Auth | JWT claim `tenantId` required |
| Roles | Director, Supervisor |
| Tenant isolation | `v.TenantId == tenantId` |
| Guard | Returns 409 if `visit.Status != Scheduled` |
| Response 204 | Visit cancelled |
| Response 404 | Visit not found or belongs to another tenant |
| Response 409 | Visit is not in Scheduled status |

No request body.

---

## Domain

`VisitStatus` enum must include `Cancelled`. Verify it exists in `Visit.cs`; add it if missing.

---

## Frontend — api.ts

Add type and 3 functions:

```ts
export interface CreateVisitRequest {
  userId: number
  pointOfSaleId: number
  plannedDate: string
}

export const createVisit = (data: CreateVisitRequest) => api.post<Visit>('/visits', data)
export const updateVisit = (id: number, data: CreateVisitRequest) => api.put<Visit>(`/visits/${id}`, data)
export const cancelVisit = (id: number) => api.delete(`/visits/${id}`)
```

`checkIn` and `checkOut` already exist — no changes needed.

---

## Frontend — VisitsPage.tsx

### New imports

```ts
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { getVisits, getPdvs, getUsers, createVisit, updateVisit, cancelVisit, type Visit, type CreateVisitRequest } from '../lib/api'
import { X, Plus, Pencil, Trash2, ChevronDown } from 'lucide-react'
```

### Role guard

Read `user.role` from `localStorage` (`JSON.parse(localStorage.getItem('user') || '{}')`). Show "Nueva visita", "Editar", and "Cancelar" buttons only when `role === 'Director' || role === 'Supervisor'`.

### State added

```ts
const [showForm, setShowForm] = useState(false)
const [editing, setEditing] = useState<Visit | null>(null)
const [selected, setSelected] = useState<Visit | null>(null)
```

### Queries added

```ts
const { data: pdvs = [] } = useQuery({ queryKey: ['pdvs'], queryFn: () => getPdvs().then(r => r.data) })
const { data: users = [] } = useQuery({ queryKey: ['users'], queryFn: () => getUsers().then(r => r.data) })
```

### Mutations

```ts
const createMut = useMutation({
  mutationFn: createVisit,
  onSuccess: () => { qc.invalidateQueries({ queryKey: ['visits'] }); setShowForm(false) },
})
const updateMut = useMutation({
  mutationFn: ({ id, data }: { id: number; data: CreateVisitRequest }) => updateVisit(id, data),
  onSuccess: () => { qc.invalidateQueries({ queryKey: ['visits'] }); setEditing(null); setSelected(null) },
})
const cancelMut = useMutation({
  mutationFn: cancelVisit,
  onSuccess: () => { qc.invalidateQueries({ queryKey: ['visits'] }); setSelected(null) },
})
```

### "Nueva visita" button

Visible only to Director/Supervisor. `onClick`: `setShowForm(true); setEditing(null)`.

### Inline create/edit form

Appears above the list (below date picker row), renders when `showForm || editing`. Uses `key={editing ? \`edit-${editing.id}\` : 'create'}` to force remount on mode switch.

**Form fields:**

| Field | Type | Required |
|---|---|---|
| Promotor | select | ✅ — users filtered to `role === 'Promoter'` |
| PDV | select | ✅ — all PDVs from `getPdvs()` |
| Fecha planificada | date input | ✅ |

- Create: calls `createMut.mutate({ userId, pointOfSaleId, plannedDate })`
- Edit: calls `updateMut.mutate({ id: editing.id, data: { userId, pointOfSaleId, plannedDate } })`

### Detail panel

Right-side panel (same layout as PDV detail panel), shown when `selected !== null`. Clicking a visit row sets `selected`. Content:

- PDV name + address
- Assigned promoter name
- Planned date
- Status badge
- Check-in time (if present)
- Check-out time (if present)
- Duration in minutes (if both present)
- Tienda Perfecta score (if present)
- Notes (if present)

**Buttons (bottom of panel):**

1. **Editar** — visible only if `selected.status === 'Scheduled'` AND user is Director/Supervisor. Sets `editing = selected`, `showForm = false`.
2. **Cancelar visita** — visible only if `selected.status === 'Scheduled'` AND user is Director/Supervisor. Shows `confirm(...)`, on confirm calls `cancelMut.mutate(selected.id)`.
3. **Cerrar** — always visible. Calls `setSelected(null)`.

### STATUS_CONFIG update

Add `Cancelled` entry:
```ts
Cancelled: { label: 'Cancelada', color: 'bg-gray-100 text-gray-500', icon: XCircle },
```

---

## Files Changed

| Action | File |
|---|---|
| Modify | `backend/src/wonderd3v.Web/FieldEx/Visits/VisitEndpoints.cs` |
| Modify | `frontend/src/lib/api.ts` |
| Modify | `frontend/src/pages/VisitsPage.tsx` |

---

## Out of Scope

- SurveyId assignment in create form (deferred)
- Check-in / check-out from web (mobile-only)
- Edit or cancel visits in non-Scheduled status
- Bulk cancel
- Pagination
