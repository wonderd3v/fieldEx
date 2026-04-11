# PDV Complete CRUD Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add DELETE to the PDV backend endpoint, wire up the `deletePdv` API function, and build the Create/Edit/Delete UI in PdvsPage.tsx.

**Architecture:** Backend adds one endpoint following the exact pattern of `DeleteGoalEndpoint`. Frontend adds `deletePdv` to api.ts, then extends `PdvsPage.tsx` with a `PdvForm` component (inline above the list, same pattern as `GoalsPage.tsx`), mutations for create/update/delete, and Editar/Eliminar buttons in the detail panel.

**Tech Stack:** .NET 9 FastEndpoints (backend), React 19 + TypeScript + Vite + TanStack Query + Tailwind CSS v4 (frontend)

---

## File Map

| Action | File |
|--------|------|
| Create | `backend/tests/wonderd3v.FunctionalTests/ApiEndpoints/FieldEx/PdvEndpointTests.cs` |
| Modify | `backend/src/wonderd3v.Web/FieldEx/PointsOfSale/PdvEndpoints.cs` |
| Modify | `frontend/src/lib/api.ts` |
| Modify | `frontend/src/pages/PdvsPage.tsx` |

---

## Task 1: Backend DELETE endpoint + test

**Files:**
- Create: `backend/tests/wonderd3v.FunctionalTests/ApiEndpoints/FieldEx/PdvEndpointTests.cs`
- Modify: `backend/src/wonderd3v.Web/FieldEx/PointsOfSale/PdvEndpoints.cs`

- [ ] **Step 1: Create the failing functional test**

Create `backend/tests/wonderd3v.FunctionalTests/ApiEndpoints/FieldEx/PdvEndpointTests.cs`:

```csharp
using System.Net;
using System.Net.Http.Headers;
using System.Net.Http.Json;

namespace wonderd3v.FunctionalTests.ApiEndpoints.FieldEx;

// LoginResponse already defined in CoverageEndpointTests.cs — do not redefine.

public record CreatePdvPayload(
  string Name, string Code, string Address,
  string? City, string? Channel, string? Profile,
  double? Latitude, double? Longitude,
  int? AssignedUserId, string? ContactName, string? ContactPhone
);

public record PdvListItem(
  int Id, string Name, string Code, string Address,
  string? City, string? Channel, string? Profile,
  double? Latitude, double? Longitude, string Status,
  int? AssignedUserId, string? AssignedUserName, string? LastVisitAt, int? LastScore
);

[Collection("Sequential")]
public class PdvEndpointTests(CustomWebApplicationFactory<Program> factory)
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
  public async Task DeletePdv_ReturnsNoContent_AndPdvIsGone()
  {
    await AuthenticateAsync();

    // Create a dedicated PDV to delete
    var payload = new CreatePdvPayload(
      Name: "PDV To Delete",
      Code: "TEST-DEL-001",
      Address: "Calle Test 123",
      City: "Santo Domingo",
      Channel: "Traditional",
      Profile: "C",
      Latitude: null, Longitude: null,
      AssignedUserId: null, ContactName: null, ContactPhone: null
    );
    var createResponse = await _client.PostAsJsonAsync("/api/fieldex/pdvs", payload);
    createResponse.StatusCode.ShouldBe(HttpStatusCode.Created);
    var created = await createResponse.Content.ReadFromJsonAsync<PdvListItem>();
    created.ShouldNotBeNull();

    // Delete it
    var deleteResponse = await _client.DeleteAsync($"/api/fieldex/pdvs/{created.Id}");
    deleteResponse.StatusCode.ShouldBe(HttpStatusCode.NoContent);

    // Confirm gone from list
    var pdvs = await _client.GetFromJsonAsync<List<PdvListItem>>("/api/fieldex/pdvs");
    pdvs.ShouldNotBeNull();
    pdvs.ShouldNotContain(p => p.Id == created.Id);
  }

  [Fact]
  public async Task DeletePdv_ReturnsNotFound_ForUnknownId()
  {
    await AuthenticateAsync();

    var response = await _client.DeleteAsync("/api/fieldex/pdvs/99999");

    response.StatusCode.ShouldBe(HttpStatusCode.NotFound);
  }

  [Fact]
  public async Task DeletePdv_ReturnsUnauthorized_WhenNoToken()
  {
    _client.DefaultRequestHeaders.Authorization = null;

    var response = await _client.DeleteAsync("/api/fieldex/pdvs/1");

    response.StatusCode.ShouldBe(HttpStatusCode.Unauthorized);
  }
}
```

- [ ] **Step 2: Build test project — confirm compile only (no Docker needed yet)**

```bash
cd /c/Users/El\ Laican/OneDrive/Escritorio/wonderd3v/backend
dotnet build tests/wonderd3v.FunctionalTests
```

Expected: Build succeeded, 0 errors. If you get a duplicate type error check that `LoginResponse`, `PdvListItem`, or `CreatePdvPayload` are not already defined elsewhere in the same namespace.

- [ ] **Step 3: Add DELETE endpoint to PdvEndpoints.cs**

Append this class at the end of `backend/src/wonderd3v.Web/FieldEx/PointsOfSale/PdvEndpoints.cs` (after the closing `}` of `UpdatePdvEndpoint`):

```csharp
// DELETE /api/fieldex/pdvs/{id}
public class DeletePdvEndpoint(AppDbContext db) : EndpointWithoutRequest
{
  public override void Configure() { Delete("/api/fieldex/pdvs/{id}"); Claims("tenantId"); }
  public override async Task HandleAsync(CancellationToken ct)
  {
    var tenantId = int.Parse(User.FindFirst("tenantId")!.Value);
    var id = Route<int>("id");
    var pdv = await db.PointsOfSale.FirstOrDefaultAsync(x => x.Id == id && x.TenantId == tenantId, ct);
    if (pdv == null) { await SendNotFoundAsync(ct); return; }
    db.PointsOfSale.Remove(pdv);
    await db.SaveChangesAsync(ct);
    await SendNoContentAsync(ct);
  }
}
```

- [ ] **Step 4: Build full solution — 0 errors, 0 warnings**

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

- [ ] **Step 5: Commit**

```bash
cd /c/Users/El\ Laican/OneDrive/Escritorio/wonderd3v
git add backend/src/wonderd3v.Web/FieldEx/PointsOfSale/PdvEndpoints.cs \
        backend/tests/wonderd3v.FunctionalTests/ApiEndpoints/FieldEx/PdvEndpointTests.cs
git commit -m "feat: add DELETE /api/fieldex/pdvs/{id} endpoint with functional tests"
```

---

## Task 2: Frontend — add deletePdv to api.ts

**Files:**
- Modify: `frontend/src/lib/api.ts`

- [ ] **Step 1: Add deletePdv function**

In `frontend/src/lib/api.ts`, find the PDVs section:

```typescript
// PDVs
export const getPdvs = () => api.get<Pdv[]>('/pdvs')
export const createPdv = (data: Partial<Pdv>) => api.post<Pdv>('/pdvs', data)
export const updatePdv = (id: number, data: Partial<Pdv>) => api.put(`/pdvs/${id}`, data)
```

Replace with:

```typescript
// PDVs
export const getPdvs = () => api.get<Pdv[]>('/pdvs')
export const getPdv = (id: number) => api.get<Pdv>(`/pdvs/${id}`)
export const createPdv = (data: Partial<Pdv>) => api.post<Pdv>('/pdvs', data)
export const updatePdv = (id: number, data: Partial<Pdv>) => api.put(`/pdvs/${id}`, data)
export const deletePdv = (id: number) => api.delete(`/pdvs/${id}`)
```

- [ ] **Step 2: TypeScript check**

```bash
cd /c/Users/El\ Laican/OneDrive/Escritorio/wonderd3v/frontend
npm run build
```

Expected: Build succeeded with no TypeScript errors.

- [ ] **Step 3: Commit**

```bash
cd /c/Users/El\ Laican/OneDrive/Escritorio/wonderd3v
git add frontend/src/lib/api.ts
git commit -m "feat: add deletePdv (and getPdv) to api.ts"
```

---

## Task 3: Frontend — Create/Edit/Delete UI in PdvsPage.tsx

**Files:**
- Modify: `frontend/src/pages/PdvsPage.tsx`

This task adds mutations, an inline `PdvForm` component, wires the "Nuevo PDV" button, and adds Editar/Eliminar to the detail panel.

- [ ] **Step 1: Update imports at the top of PdvsPage.tsx**

Replace the current import block (lines 1–8):

```typescript
import { useQuery } from '@tanstack/react-query'
import { getPdvs, type Pdv } from '../lib/api'
import { useState } from 'react'
import { Search, Plus, MapPin, Star, User, CheckCircle, XCircle, Clock, List, Map } from 'lucide-react'
import { clsx } from 'clsx'
import { MapContainer, TileLayer, Marker, Popup, useMap } from 'react-leaflet'
import L from 'leaflet'
```

With:

```typescript
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { getPdvs, getUsers, createPdv, updatePdv, deletePdv, type Pdv } from '../lib/api'
import { useState } from 'react'
import { Search, Plus, MapPin, Star, User, CheckCircle, XCircle, Clock, List, Map, Pencil, Trash2, X, ChevronDown } from 'lucide-react'
import { clsx } from 'clsx'
import { MapContainer, TileLayer, Marker, Popup, useMap } from 'react-leaflet'
import L from 'leaflet'
```

- [ ] **Step 2: Add state, queries, and mutations to PdvsPage component**

Find the block inside `export default function PdvsPage()` that starts with:

```typescript
  const { data = [], isLoading } = useQuery({ queryKey: ['pdvs'], queryFn: () => getPdvs().then(r => r.data) })
  const [search, setSearch] = useState('')
  const [channelFilter, setChannelFilter] = useState('')
  const [selected, setSelected] = useState<Pdv | null>(null)
  const [view, setView] = useState<'list' | 'map'>('list')
```

Replace with:

```typescript
  const qc = useQueryClient()
  const { data = [], isLoading } = useQuery({ queryKey: ['pdvs'], queryFn: () => getPdvs().then(r => r.data) })
  const { data: users = [] } = useQuery({ queryKey: ['users'], queryFn: () => getUsers().then(r => r.data) })
  const [search, setSearch] = useState('')
  const [channelFilter, setChannelFilter] = useState('')
  const [selected, setSelected] = useState<Pdv | null>(null)
  const [view, setView] = useState<'list' | 'map'>('list')
  const [showForm, setShowForm] = useState(false)
  const [editing, setEditing] = useState<Pdv | null>(null)

  const createMut = useMutation({
    mutationFn: createPdv,
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['pdvs'] }); setShowForm(false) },
  })
  const updateMut = useMutation({
    mutationFn: ({ id, data }: { id: number; data: Partial<Pdv> }) => updatePdv(id, data),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['pdvs'] }); setEditing(null) },
  })
  const deleteMut = useMutation({
    mutationFn: deletePdv,
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['pdvs'] }); setSelected(null) },
  })
```

- [ ] **Step 3: Wire up "Nuevo PDV" button**

Find this button (currently has no `onClick`):

```typescript
              <button className="flex items-center gap-2 px-4 py-2.5 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl text-sm font-semibold transition shadow-lg shadow-indigo-200">
                <Plus size={16} /> Nuevo PDV
              </button>
```

Replace with:

```typescript
              <button
                onClick={() => { setShowForm(true); setEditing(null); setView('list') }}
                className="flex items-center gap-2 px-4 py-2.5 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl text-sm font-semibold transition shadow-lg shadow-indigo-200"
              >
                <Plus size={16} /> Nuevo PDV
              </button>
```

- [ ] **Step 4: Insert inline form between header and list/map views**

Find this line (the closing tag of the header block followed by the list view):

```typescript
        </div>

        {/* List view */}
```

Replace with:

```typescript
        </div>

        {/* Inline Create/Edit form */}
        {(showForm || editing) && (
          <div className="p-4 border-b bg-white">
            <PdvForm
              pdv={editing}
              users={users}
              onSubmit={(data) => {
                if (editing) updateMut.mutate({ id: editing.id, data })
                else createMut.mutate(data)
              }}
              onCancel={() => { setShowForm(false); setEditing(null) }}
              loading={createMut.isPending || updateMut.isPending}
            />
          </div>
        )}

        {/* List view */}
```

- [ ] **Step 5: Replace detail panel action buttons**

Find this block in the detail panel section:

```typescript
          <button className="mt-6 w-full py-2.5 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl text-sm font-semibold transition">
            Ver historial de visitas
          </button>
          <button onClick={() => setSelected(null)} className="mt-2 w-full py-2.5 bg-gray-100 hover:bg-gray-200 text-gray-700 rounded-xl text-sm font-medium transition">
            Cerrar
          </button>
```

Replace with:

```typescript
          <button
            onClick={() => { setEditing(selected); setShowForm(false); setView('list') }}
            className="mt-6 w-full py-2.5 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl text-sm font-semibold transition flex items-center justify-center gap-2"
          >
            <Pencil size={14} /> Editar PDV
          </button>
          <button
            onClick={() => { if (confirm(`¿Eliminar "${selected!.name}"?`)) deleteMut.mutate(selected!.id) }}
            disabled={deleteMut.isPending}
            className="mt-2 w-full py-2.5 bg-red-50 hover:bg-red-100 text-red-600 rounded-xl text-sm font-medium transition disabled:opacity-50 flex items-center justify-center gap-2"
          >
            <Trash2 size={14} /> Eliminar PDV
          </button>
          <button onClick={() => setSelected(null)} className="mt-2 w-full py-2.5 bg-gray-100 hover:bg-gray-200 text-gray-700 rounded-xl text-sm font-medium transition">
            Cerrar
          </button>
```

- [ ] **Step 6: Add PdvForm component at the end of PdvsPage.tsx**

Append after the closing `}` of the `InfoRow` function (at the very end of the file):

```typescript
// ─── PDV Form ────────────────────────────────────────────────────────────────
function PdvForm({ pdv, users, onSubmit, onCancel, loading }: {
  pdv: Pdv | null
  users: { id: number; name: string; role: string }[]
  onSubmit: (data: Partial<Pdv>) => void
  onCancel: () => void
  loading: boolean
}) {
  const [form, setForm] = useState({
    name: pdv?.name ?? '',
    code: pdv?.code ?? '',
    address: pdv?.address ?? '',
    city: pdv?.city ?? '',
    channel: pdv?.channel ?? '',
    profile: pdv?.profile ?? '',
    assignedUserId: pdv?.assignedUserId?.toString() ?? '',
    latitude: pdv?.latitude?.toString() ?? '',
    longitude: pdv?.longitude?.toString() ?? '',
    status: pdv?.status ?? 'Active',
  })

  const set = (k: string, v: string) => setForm(f => ({ ...f, [k]: v }))

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    onSubmit({
      name: form.name,
      code: form.code,
      address: form.address,
      city: form.city || undefined,
      channel: form.channel || undefined,
      profile: form.profile || undefined,
      assignedUserId: form.assignedUserId ? Number(form.assignedUserId) : undefined,
      latitude: form.latitude ? Number(form.latitude) : undefined,
      longitude: form.longitude ? Number(form.longitude) : undefined,
      ...(pdv ? { status: form.status } : {}),
    })
  }

  const promoters = users.filter(u => u.role === 'Promoter')

  return (
    <form onSubmit={handleSubmit} className="bg-white rounded-xl border border-indigo-200 shadow-sm p-5">
      <div className="flex items-center justify-between mb-4">
        <h3 className="font-bold text-gray-900">{pdv ? 'Editar PDV' : 'Nuevo PDV'}</h3>
        <button type="button" onClick={onCancel} className="p-1.5 text-gray-400 hover:text-gray-600 rounded-lg">
          <X size={16} />
        </button>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <div>
          <label className="block text-xs font-medium text-gray-500 mb-1">Nombre *</label>
          <input required value={form.name} onChange={e => set('name', e.target.value)}
            className="w-full px-3 py-2 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
            placeholder="La Sirena Plaza Central" />
        </div>
        <div>
          <label className="block text-xs font-medium text-gray-500 mb-1">Código *</label>
          <input required value={form.code} onChange={e => set('code', e.target.value)}
            disabled={!!pdv}
            className="w-full px-3 py-2 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500 disabled:bg-gray-50 disabled:text-gray-400"
            placeholder="PDV-011" />
        </div>
        <div className="sm:col-span-2">
          <label className="block text-xs font-medium text-gray-500 mb-1">Dirección *</label>
          <input required value={form.address} onChange={e => set('address', e.target.value)}
            className="w-full px-3 py-2 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
            placeholder="Av. 27 de Febrero, Santo Domingo" />
        </div>
        <div>
          <label className="block text-xs font-medium text-gray-500 mb-1">Ciudad</label>
          <input value={form.city} onChange={e => set('city', e.target.value)}
            className="w-full px-3 py-2 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
            placeholder="Santo Domingo" />
        </div>
        <div>
          <label className="block text-xs font-medium text-gray-500 mb-1">Canal</label>
          <div className="relative">
            <select value={form.channel} onChange={e => set('channel', e.target.value)}
              className="w-full px-3 py-2 pr-8 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500 appearance-none bg-white">
              <option value="">Sin canal</option>
              {['Supermarket', 'Pharmacy', 'Minimarket', 'Traditional'].map(c => (
                <option key={c} value={c}>{c}</option>
              ))}
            </select>
            <ChevronDown size={14} className="absolute right-2.5 top-1/2 -translate-y-1/2 text-gray-400 pointer-events-none" />
          </div>
        </div>
        <div>
          <label className="block text-xs font-medium text-gray-500 mb-1">Perfil</label>
          <div className="relative">
            <select value={form.profile} onChange={e => set('profile', e.target.value)}
              className="w-full px-3 py-2 pr-8 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500 appearance-none bg-white">
              <option value="">Sin perfil</option>
              {['A', 'B', 'C'].map(p => <option key={p} value={p}>Perfil {p}</option>)}
            </select>
            <ChevronDown size={14} className="absolute right-2.5 top-1/2 -translate-y-1/2 text-gray-400 pointer-events-none" />
          </div>
        </div>
        <div>
          <label className="block text-xs font-medium text-gray-500 mb-1">Promotor asignado</label>
          <div className="relative">
            <select value={form.assignedUserId} onChange={e => set('assignedUserId', e.target.value)}
              className="w-full px-3 py-2 pr-8 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500 appearance-none bg-white">
              <option value="">Sin asignar</option>
              {promoters.map(u => <option key={u.id} value={u.id}>{u.name}</option>)}
            </select>
            <ChevronDown size={14} className="absolute right-2.5 top-1/2 -translate-y-1/2 text-gray-400 pointer-events-none" />
          </div>
        </div>
        {pdv && (
          <div>
            <label className="block text-xs font-medium text-gray-500 mb-1">Estado</label>
            <div className="relative">
              <select value={form.status} onChange={e => set('status', e.target.value)}
                className="w-full px-3 py-2 pr-8 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500 appearance-none bg-white">
                <option value="Active">Activo</option>
                <option value="Inactive">Inactivo</option>
                <option value="Pending">Pendiente</option>
              </select>
              <ChevronDown size={14} className="absolute right-2.5 top-1/2 -translate-y-1/2 text-gray-400 pointer-events-none" />
            </div>
          </div>
        )}
        <div>
          <label className="block text-xs font-medium text-gray-500 mb-1">Latitud</label>
          <input type="number" step="any" value={form.latitude} onChange={e => set('latitude', e.target.value)}
            className="w-full px-3 py-2 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
            placeholder="18.4861" />
        </div>
        <div>
          <label className="block text-xs font-medium text-gray-500 mb-1">Longitud</label>
          <input type="number" step="any" value={form.longitude} onChange={e => set('longitude', e.target.value)}
            className="w-full px-3 py-2 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
            placeholder="-69.9312" />
        </div>
      </div>

      <div className="flex justify-end gap-2 mt-4">
        <button type="button" onClick={onCancel}
          className="px-4 py-2 text-sm font-medium text-gray-700 bg-gray-100 hover:bg-gray-200 rounded-xl transition">
          Cancelar
        </button>
        <button type="submit" disabled={loading}
          className="px-4 py-2 text-sm font-semibold text-white bg-indigo-600 hover:bg-indigo-700 rounded-xl transition disabled:opacity-50">
          {loading ? 'Guardando...' : pdv ? 'Guardar cambios' : 'Crear PDV'}
        </button>
      </div>
    </form>
  )
}
```

- [ ] **Step 7: TypeScript build check**

```bash
cd /c/Users/El\ Laican/OneDrive/Escritorio/wonderd3v/frontend
npm run build
```

Expected: Build succeeded, 0 TypeScript errors. Common errors to watch for:
- `Property 'role' does not exist on type '...'` → check that `users` is typed as `FieldUser[]` (it is, from `getUsers()`)
- `Argument of type 'Partial<Pdv>' is not assignable` → check the `onSubmit` callback signature in PdvForm matches the caller

- [ ] **Step 8: Commit**

```bash
cd /c/Users/El\ Laican/OneDrive/Escritorio/wonderd3v
git add frontend/src/pages/PdvsPage.tsx
git commit -m "feat: add Create/Edit/Delete UI to PdvsPage (inline form + detail panel actions)"
```

---

## Quick Reference

| What | Command |
|------|---------|
| Build backend | `cd backend && dotnet build wonderd3v.sln` |
| PDV tests (needs Docker DB) | `cd backend && dotnet test tests/wonderd3v.FunctionalTests --filter "PdvEndpoint"` |
| Start DB | `docker compose up db -d` (from repo root) |
| Frontend build/type-check | `cd frontend && npm run build` |
| Frontend dev server | `cd frontend && npm run dev` → http://localhost:5173 |
| Backend dev server | `cd backend && dotnet run --project src/wonderd3v.Web --launch-profile http` |

> **Manual smoke test after Task 3:**
> 1. `docker compose up db -d` then start backend + frontend
> 2. Login as `admin` / `123456` → navigate to Puntos de Venta
> 3. Click "Nuevo PDV" → form appears above list → fill fields → Crear PDV → new PDV appears in list
> 4. Click a PDV → detail panel → Editar PDV → form pre-fills → save → list refreshes
> 5. Click a PDV → detail panel → Eliminar PDV → confirm → PDV removed from list
