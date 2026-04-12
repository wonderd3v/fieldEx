# Products CRUD — Design Spec

**Date:** 2026-04-12
**Feature:** Products CRUD (Create + Edit + Deactivate/Reactivate frontend, Update + ToggleActive backend, role restrictions)
**Status:** Approved

---

## Context

The Products resource already has LIST and CREATE endpoints on the backend. The frontend shows a read-only card grid. This spec adds the missing UPDATE and TOGGLE-ACTIVE backend endpoints, wires up Create/Edit/Deactivate/Reactivate flows on the frontend, and adds a detail panel for each product.

---

## Backend

### Role restriction on existing CreateProductEndpoint

Add `Roles("Director", "Supervisor")` to `CreateProductEndpoint.Configure()`. No logic change.

### PUT /api/fieldex/products/{id}

| Field | Value |
|---|---|
| Route | `PUT /api/fieldex/products/{id}` |
| Auth | JWT claim `tenantId` required |
| Roles | Director, Supervisor |
| Tenant isolation | `p.TenantId == tenantId` |
| Response 200 | Updated `ProductDto` |
| Response 404 | Product not found or belongs to another tenant |

**Request body:**
```json
{
  "name": "string (required)",
  "code": "string (required)",
  "barcode": "string (optional)",
  "category": "string (optional)",
  "brand": "string (optional)",
  "suggestedPrice": "decimal (optional)"
}
```

### PATCH /api/fieldex/products/{id}/toggle-active

Flips `IsActive` — deactivates if currently active, reactivates if currently inactive.

| Field | Value |
|---|---|
| Route | `PATCH /api/fieldex/products/{id}/toggle-active` |
| Auth | JWT claim `tenantId` required |
| Roles | Director, Supervisor |
| Tenant isolation | `p.TenantId == tenantId` |
| Response 204 | IsActive toggled |
| Response 404 | Product not found or belongs to another tenant |

No request body.

---

## Frontend — api.ts

Add interface and 2 functions:

```ts
export interface CreateProductPayload {
  name: string
  code: string
  barcode?: string
  category?: string
  brand?: string
  suggestedPrice?: number
}

export const updateProduct = (id: number, data: CreateProductPayload) => api.put<Product>(`/products/${id}`, data)
export const toggleProductActive = (id: number) => api.patch(`/products/${id}/toggle-active`)
```

Replace existing `createProduct` signature with:
```ts
export const createProduct = (data: CreateProductPayload) => api.post<Product>('/products', data)
```

---

## Frontend — ProductsPage.tsx

### New imports

```ts
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { getProducts, createProduct, updateProduct, toggleProductActive, type Product, type CreateProductPayload } from '../lib/api'
import { X, Plus, Pencil, ChevronDown } from 'lucide-react'
```

### Role guard

Read `user.role` from `localStorage` (`JSON.parse(localStorage.getItem('user') || '{}')`). Show "Nuevo producto", "Editar", "Desactivar", and "Reactivar" buttons only when `role === 'Director' || role === 'Supervisor'`.

### State added

```ts
const [selectedId, setSelectedId] = useState<number | null>(null)
const [showForm, setShowForm] = useState(false)
const [editing, setEditing] = useState<Product | null>(null)
const [activeFilter, setActiveFilter] = useState<'all' | 'active' | 'inactive'>('all')
```

Derive selected from query data:
```ts
const selected = data.find(p => p.id === selectedId) ?? null
```

### Mutations

```ts
const createMut = useMutation({
  mutationFn: createProduct,
  onSuccess: () => { qc.invalidateQueries({ queryKey: ['products'] }); setShowForm(false) },
})
const updateMut = useMutation({
  mutationFn: ({ id, data }: { id: number; data: CreateProductPayload }) => updateProduct(id, data),
  onSuccess: () => { qc.invalidateQueries({ queryKey: ['products'] }); setEditing(null); setSelectedId(null) },
})
const toggleMut = useMutation({
  mutationFn: toggleProductActive,
  onSuccess: () => { qc.invalidateQueries({ queryKey: ['products'] }) },
})
```

### "Nuevo producto" button

Visible only to Director/Supervisor. `onClick`: `setShowForm(true); setEditing(null)`.

### Inline create/edit form

Appears above the grid, renders when `showForm || editing`. Uses `key={editing ? \`edit-${editing.id}\` : 'create'}` to force remount on mode switch.

**Form fields:**

| Field | Type | Required |
|---|---|---|
| Nombre | text input | ✅ |
| Código | text input | ✅ |
| Código de barras | text input | ❌ |
| Categoría | text input | ❌ |
| Marca | text input | ❌ |
| Precio sugerido | number input | ❌ |

- Create: calls `createMut.mutate({ name, code, barcode, category, brand, suggestedPrice })`
- Edit: calls `updateMut.mutate({ id: editing.id, data: { name, code, barcode, category, brand, suggestedPrice } })`

### Filter pills

Three pills above the grid:
- **Todos** — shows all products
- **Activos** — shows only `isActive === true`
- **Inactivos** — shows only `isActive === false`

Combined with the existing category `<select>` filter and search input.

### Inactive product cards

Inactive products (`isActive === false`) are displayed with:
- Greyed-out card styling (`opacity-50` or `bg-gray-50`)
- "Inactivo" badge (small, grey)

### Detail panel

Right-side panel (same layout as PDV/Visit detail panel), shown when `selected !== null`. Clicking a product card sets `selectedId`. Content:

- Product name
- Brand
- Code + Barcode (if present)
- Category
- Suggested price (if present)
- Active/Inactive status badge

**Buttons (bottom of panel):**

1. **Editar** — visible only to Director/Supervisor. Sets `editing = selected`, `showForm = false`.
2. **Desactivar** — visible only to Director/Supervisor AND `selected.isActive === true`. Calls `toggleMut.mutate(selected.id)`.
3. **Reactivar** — visible only to Director/Supervisor AND `selected.isActive === false`. Calls `toggleMut.mutate(selected.id)`.
4. **Cerrar** — always visible. Calls `setSelectedId(null)`.

---

## Files Changed

| Action | File |
|---|---|
| Modify | `backend/src/wonderd3v.Web/FieldEx/Products/ProductEndpoints.cs` |
| Modify | `frontend/src/lib/api.ts` |
| Modify | `frontend/src/pages/ProductsPage.tsx` |

---

## Out of Scope

- Image upload (`imageUrl` field — deferred)
- Bulk deactivate
- Pagination
- Product-to-survey assignment
