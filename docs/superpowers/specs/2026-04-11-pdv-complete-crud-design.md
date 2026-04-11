# PDV Complete CRUD — Design Spec

**Date:** 2026-04-11
**Feature:** PDV Complete CRUD (Delete backend + Create/Edit/Delete frontend)
**Status:** Approved

---

## Context

The PDV (Point of Sale) resource has GET list, GET by id, POST, and PUT already implemented. This spec adds the missing DELETE endpoint and wires up the frontend Create, Edit, and Delete flows. The "Nuevo PDV" button currently does nothing; there is no Edit button; the detail panel has no Delete action.

---

## Backend

### DELETE /api/fieldex/pdvs/{id}

| Field | Value |
|---|---|
| Route | `DELETE /api/fieldex/pdvs/{id}` |
| Auth | JWT claim `tenantId` required |
| Tenant isolation | `p.TenantId == tenantId` in query |
| Delete type | Hard delete |
| Response 204 | PDV deleted |
| Response 404 | PDV not found or belongs to another tenant |

No request body. Uses `Route<int>("id")` consistent with all other endpoints.

---

## Frontend — api.ts

Add one function:

```ts
export const deletePdv = (id: number) => api.delete(`/pdvs/${id}`)
```

No other changes to api.ts — `createPdv` and `updatePdv` already exist.

---

## Frontend — PdvsPage.tsx

### Mutations added

```ts
const createMut = useMutation({ mutationFn: createPdv, onSuccess: ... })
const updateMut = useMutation({ mutationFn: ({ id, data }) => updatePdv(id, data), onSuccess: ... })
const deleteMut = useMutation({ mutationFn: deletePdv, onSuccess: ... })
```

On success: invalidate `['pdvs']` query. Create/Edit also close the form. Delete also closes the detail panel.

### State added

```ts
const [showForm, setShowForm] = useState(false)
const [editing, setEditing] = useState<Pdv | null>(null)
```

### Inline Create/Edit form

- Appears above the list (list view only), below the header/search bar
- Same GoalsPage pattern: renders when `showForm || editing`
- "Nuevo PDV" button sets `showForm = true`, `editing = null`
- "Editar" button in detail panel sets `editing = selected`, `showForm = false`
- Form fields:

| Field | Type | Required | Notes |
|---|---|---|---|
| Name | text | ✅ | |
| Code | text | ✅ | |
| Address | text | ✅ | |
| City | text | ❌ | |
| Channel | select | ❌ | Supermarket, Pharmacy, Minimarket, Traditional |
| Profile | select | ❌ | A, B, C |
| Assigned Promoter | select | ❌ | Populated from `getUsers()`, filtered to Promoter role |
| Latitude | number | ❌ | |
| Longitude | number | ❌ | |
| Status | select | Edit only | Active, Inactive, Pending |

- Create: calls `createPdv`, uses `CreatePdvRequest` shape (no Status — backend defaults to Active)
- Edit: calls `updatePdv(id, data)`, uses `UpdatePdvRequest` shape (includes Status)

### Detail panel additions

Two new buttons added below existing content:

1. **Editar** — opens inline form pre-populated with selected PDV data, switches to list view if currently in map view
2. **Eliminar** — calls `confirm('¿Eliminar …?')`, on confirm calls `deleteMut.mutate(selected.id)`, closes panel

---

## Files Changed

| Action | File |
|---|---|
| Modify | `backend/src/wonderd3v.Web/FieldEx/PointsOfSale/PdvEndpoints.cs` |
| Modify | `frontend/src/lib/api.ts` |
| Modify | `frontend/src/pages/PdvsPage.tsx` |

---

## Out of Scope

- PATCH endpoint (PUT covers full updates; no partial-update UI pattern needed)
- "Ver historial de visitas" button (separate feature)
- Form validation beyond HTML `required` attributes
- Bulk delete
- ContactName / ContactPhone fields (backend accepts them; not surfaced in the UI)
