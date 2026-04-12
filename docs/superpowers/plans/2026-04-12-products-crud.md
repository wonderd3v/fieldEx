# Products CRUD Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add Update and ToggleActive backend endpoints, wire up Create/Edit/Deactivate/Reactivate in the frontend, and add role restrictions to the existing Create endpoint.

**Architecture:** Three isolated tasks — backend endpoints + tests, api.ts functions, ProductsPage.tsx full CRUD UI. Backend uses FastEndpoints with tenant isolation and role guards. Frontend follows the same selectedId-from-query-cache pattern established by VisitsPage and PdvsPage.

**Tech Stack:** .NET 9, FastEndpoints, EF Core 9 (PostgreSQL), xUnit + Shouldly for tests; React 19, TypeScript, TanStack React Query v5, Tailwind CSS v4, Axios, clsx.

---

## File Map

| Action | File |
|---|---|
| Modify | `backend/src/wonderd3v.Web/FieldEx/Products/ProductEndpoints.cs` |
| Create | `backend/tests/wonderd3v.FunctionalTests/ApiEndpoints/FieldEx/ProductEndpointTests.cs` |
| Modify | `frontend/src/lib/api.ts` |
| Modify | `frontend/src/pages/ProductsPage.tsx` |

---

## Context for All Tasks

**Demo credentials (for tests):**
- `admin` / `123456` — Director (TenantId = 4)
- `ana.rodriguez` / `123456` — Promoter (TenantId = 4)

**Seeded products** (TenantId = 4, all `IsActive = true`): Ids 1–10 (P-001 through P-010).

**Existing backend file:** `backend/src/wonderd3v.Web/FieldEx/Products/ProductEndpoints.cs`
```csharp
using System.Security.Claims;
using wonderd3v.Core.FieldExAggregate;
using wonderd3v.Infrastructure.Data;

namespace wonderd3v.Web.FieldEx.Products;

public record ProductDto(int Id, string Name, string Code, string? Barcode, string? Category, string? Brand, decimal? SuggestedPrice, bool IsActive, string? ImageUrl);
public record CreateProductRequest(string Name, string Code, string? Barcode, string? Category, string? Brand, decimal? SuggestedPrice);

public class ListProductsEndpoint(AppDbContext db) : EndpointWithoutRequest<List<ProductDto>>
{
  public override void Configure() { Get("/api/fieldex/products"); Claims("tenantId"); }
  public override async Task HandleAsync(CancellationToken ct)
  {
    var tenantId = int.Parse(User.FindFirst("tenantId")!.Value);
    var products = await db.Products
      .Where(p => p.TenantId == tenantId)
      .OrderBy(p => p.Category).ThenBy(p => p.Name)
      .Select(p => new ProductDto(p.Id, p.Name, p.Code, p.Barcode, p.Category, p.Brand, p.SuggestedPrice, p.IsActive, p.ImageUrl))
      .ToListAsync(ct);
    await SendOkAsync(products, ct);
  }
}

public class CreateProductEndpoint(AppDbContext db) : Endpoint<CreateProductRequest, ProductDto>
{
  public override void Configure() { Post("/api/fieldex/products"); Claims("tenantId"); }
  public override async Task HandleAsync(CreateProductRequest req, CancellationToken ct)
  {
    var tenantId = int.Parse(User.FindFirst("tenantId")!.Value);
    var product = new Product
    {
      TenantId = tenantId, Name = req.Name, Code = req.Code, Barcode = req.Barcode,
      Category = req.Category, Brand = req.Brand, SuggestedPrice = req.SuggestedPrice, IsActive = true
    };
    db.Products.Add(product);
    await db.SaveChangesAsync(ct);
    await SendCreatedAtAsync("/api/fieldex/products/" + product.Id,
      new ProductDto(product.Id, product.Name, product.Code, product.Barcode, product.Category, product.Brand, product.SuggestedPrice, product.IsActive, null),
      cancellation: ct);
  }
}
```

**Functional test infrastructure:**
- `CustomWebApplicationFactory<Program>` spins up a real PostgreSQL DB (auto-migrates, seeds on start)
- `LoginResponse` already defined in `CoverageEndpointTests.cs` — do not redefine
- Tests in `[Collection("Sequential")]` share DB state — create fresh records per test for mutations
- 403 tests must use `factory.CreateClient()` (not the shared `_client`) to avoid auth header pollution

---

## Task 1: Backend — Role restriction + Update + ToggleActive endpoints

**Files:**
- Modify: `backend/src/wonderd3v.Web/FieldEx/Products/ProductEndpoints.cs`
- Create: `backend/tests/wonderd3v.FunctionalTests/ApiEndpoints/FieldEx/ProductEndpointTests.cs`

- [ ] **Step 1: Write failing tests**

Create `backend/tests/wonderd3v.FunctionalTests/ApiEndpoints/FieldEx/ProductEndpointTests.cs`:

```csharp
using System.Net;
using System.Net.Http.Headers;
using System.Net.Http.Json;

namespace wonderd3v.FunctionalTests.ApiEndpoints.FieldEx;

// LoginResponse already defined in CoverageEndpointTests.cs — do not redefine.

public record CreateProductTestPayload(string Name, string Code, string? Barcode, string? Category, string? Brand, decimal? SuggestedPrice);
public record UpdateProductTestPayload(string Name, string Code, string? Barcode, string? Category, string? Brand, decimal? SuggestedPrice);
public record ProductTestDto(int Id, string Name, string Code, string? Barcode, string? Category, string? Brand, decimal? SuggestedPrice, bool IsActive, string? ImageUrl);

[Collection("Sequential")]
public class ProductEndpointTests(CustomWebApplicationFactory<Program> factory)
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

  private async Task<ProductTestDto> CreateProductAsync()
  {
    var payload = new CreateProductTestPayload("Test Product", "TEST-P-001", null, "Bebidas", "TestBrand", 100m);
    var response = await _client.PostAsJsonAsync("/api/fieldex/products", payload);
    response.StatusCode.ShouldBe(HttpStatusCode.Created);
    var product = await response.Content.ReadFromJsonAsync<ProductTestDto>();
    product.ShouldNotBeNull();
    return product;
  }

  [Fact]
  public async Task CreateProduct_Returns403_WhenPromoter()
  {
    var client = factory.CreateClient();
    var loginResponse = await client.PostAsJsonAsync("/api/fieldex/auth/login",
      new { username = "ana.rodriguez", password = "123456" });
    var login = await loginResponse.Content.ReadFromJsonAsync<LoginResponse>();
    client.DefaultRequestHeaders.Authorization =
      new AuthenticationHeaderValue("Bearer", login!.AccessToken);

    var payload = new CreateProductTestPayload("Test", "T-001", null, null, null, null);
    var response = await client.PostAsJsonAsync("/api/fieldex/products", payload);

    response.StatusCode.ShouldBe(HttpStatusCode.Forbidden);
  }

  [Fact]
  public async Task UpdateProduct_ReturnsOk_AndUpdatesFields()
  {
    await AuthenticateAsync();
    var product = await CreateProductAsync();

    var payload = new UpdateProductTestPayload("Updated Name", "UPDATED-001", "1234567890", "Lácteos", "NewBrand", 250m);
    var response = await _client.PutAsJsonAsync($"/api/fieldex/products/{product.Id}", payload);

    response.StatusCode.ShouldBe(HttpStatusCode.OK);
    var updated = await response.Content.ReadFromJsonAsync<ProductTestDto>();
    updated.ShouldNotBeNull();
    updated.Name.ShouldBe("Updated Name");
    updated.Code.ShouldBe("UPDATED-001");
    updated.Category.ShouldBe("Lácteos");
    updated.SuggestedPrice.ShouldBe(250m);
  }

  [Fact]
  public async Task UpdateProduct_ReturnsNotFound_ForUnknownId()
  {
    await AuthenticateAsync();
    var payload = new UpdateProductTestPayload("X", "X-001", null, null, null, null);
    var response = await _client.PutAsJsonAsync("/api/fieldex/products/99999", payload);
    response.StatusCode.ShouldBe(HttpStatusCode.NotFound);
  }

  [Fact]
  public async Task UpdateProduct_Returns403_WhenPromoter()
  {
    var client = factory.CreateClient();
    var loginResponse = await client.PostAsJsonAsync("/api/fieldex/auth/login",
      new { username = "ana.rodriguez", password = "123456" });
    var login = await loginResponse.Content.ReadFromJsonAsync<LoginResponse>();
    client.DefaultRequestHeaders.Authorization =
      new AuthenticationHeaderValue("Bearer", login!.AccessToken);

    var payload = new UpdateProductTestPayload("X", "X-001", null, null, null, null);
    var response = await client.PutAsJsonAsync("/api/fieldex/products/1", payload);

    response.StatusCode.ShouldBe(HttpStatusCode.Forbidden);
  }

  [Fact]
  public async Task ToggleProductActive_TogglesIsActive_BothDirections()
  {
    await AuthenticateAsync();
    var product = await CreateProductAsync();
    product.IsActive.ShouldBeTrue();

    // Deactivate
    var deactivateResponse = await _client.PatchAsync($"/api/fieldex/products/{product.Id}/toggle-active", null);
    deactivateResponse.StatusCode.ShouldBe(HttpStatusCode.NoContent);
    var afterDeactivate = await _client.GetFromJsonAsync<List<ProductTestDto>>("/api/fieldex/products");
    afterDeactivate!.First(p => p.Id == product.Id).IsActive.ShouldBeFalse();

    // Reactivate
    var reactivateResponse = await _client.PatchAsync($"/api/fieldex/products/{product.Id}/toggle-active", null);
    reactivateResponse.StatusCode.ShouldBe(HttpStatusCode.NoContent);
    var afterReactivate = await _client.GetFromJsonAsync<List<ProductTestDto>>("/api/fieldex/products");
    afterReactivate!.First(p => p.Id == product.Id).IsActive.ShouldBeTrue();
  }

  [Fact]
  public async Task ToggleProductActive_ReturnsNotFound_ForUnknownId()
  {
    await AuthenticateAsync();
    var response = await _client.PatchAsync("/api/fieldex/products/99999/toggle-active", null);
    response.StatusCode.ShouldBe(HttpStatusCode.NotFound);
  }

  [Fact]
  public async Task ToggleProductActive_Returns403_WhenPromoter()
  {
    var client = factory.CreateClient();
    var loginResponse = await client.PostAsJsonAsync("/api/fieldex/auth/login",
      new { username = "ana.rodriguez", password = "123456" });
    var login = await loginResponse.Content.ReadFromJsonAsync<LoginResponse>();
    client.DefaultRequestHeaders.Authorization =
      new AuthenticationHeaderValue("Bearer", login!.AccessToken);

    var response = await client.PatchAsync("/api/fieldex/products/1/toggle-active", null);
    response.StatusCode.ShouldBe(HttpStatusCode.Forbidden);
  }
}
```

- [ ] **Step 2: Run tests to verify they fail**

```bash
cd backend
dotnet test tests/wonderd3v.FunctionalTests --filter "ProductEndpointTests" -q
```

Expected: 7 failures. `CreateProduct_Returns403_WhenPromoter` may pass already (CreateProductEndpoint has no role restriction yet — it won't, it'll return 201 not 403).

- [ ] **Step 3: Implement the endpoints**

Replace the full content of `backend/src/wonderd3v.Web/FieldEx/Products/ProductEndpoints.cs`:

```csharp
using System.Security.Claims;
using wonderd3v.Core.FieldExAggregate;
using wonderd3v.Infrastructure.Data;

namespace wonderd3v.Web.FieldEx.Products;

public record ProductDto(int Id, string Name, string Code, string? Barcode, string? Category, string? Brand, decimal? SuggestedPrice, bool IsActive, string? ImageUrl);
public record CreateProductRequest(string Name, string Code, string? Barcode, string? Category, string? Brand, decimal? SuggestedPrice);
public record UpdateProductRequest(string Name, string Code, string? Barcode, string? Category, string? Brand, decimal? SuggestedPrice);

public class ListProductsEndpoint(AppDbContext db) : EndpointWithoutRequest<List<ProductDto>>
{
  public override void Configure() { Get("/api/fieldex/products"); Claims("tenantId"); }
  public override async Task HandleAsync(CancellationToken ct)
  {
    var tenantId = int.Parse(User.FindFirst("tenantId")!.Value);
    var products = await db.Products
      .Where(p => p.TenantId == tenantId)
      .OrderBy(p => p.Category).ThenBy(p => p.Name)
      .Select(p => new ProductDto(p.Id, p.Name, p.Code, p.Barcode, p.Category, p.Brand, p.SuggestedPrice, p.IsActive, p.ImageUrl))
      .ToListAsync(ct);
    await SendOkAsync(products, ct);
  }
}

public class CreateProductEndpoint(AppDbContext db) : Endpoint<CreateProductRequest, ProductDto>
{
  public override void Configure()
  {
    Post("/api/fieldex/products");
    Claims("tenantId");
    Roles("Director", "Supervisor");
  }
  public override async Task HandleAsync(CreateProductRequest req, CancellationToken ct)
  {
    var tenantId = int.Parse(User.FindFirst("tenantId")!.Value);
    var product = new Product
    {
      TenantId = tenantId, Name = req.Name, Code = req.Code, Barcode = req.Barcode,
      Category = req.Category, Brand = req.Brand, SuggestedPrice = req.SuggestedPrice, IsActive = true
    };
    db.Products.Add(product);
    await db.SaveChangesAsync(ct);
    await SendCreatedAtAsync("/api/fieldex/products/" + product.Id,
      new ProductDto(product.Id, product.Name, product.Code, product.Barcode, product.Category, product.Brand, product.SuggestedPrice, product.IsActive, null),
      cancellation: ct);
  }
}

public class UpdateProductEndpoint(AppDbContext db) : Endpoint<UpdateProductRequest, ProductDto>
{
  public override void Configure()
  {
    Put("/api/fieldex/products/{id}");
    Claims("tenantId");
    Roles("Director", "Supervisor");
  }

  public override async Task HandleAsync(UpdateProductRequest req, CancellationToken ct)
  {
    var tenantId = int.Parse(User.FindFirst("tenantId")!.Value);
    var id = Route<int>("id");

    var product = await db.Products.FirstOrDefaultAsync(p => p.Id == id && p.TenantId == tenantId, ct);
    if (product is null) { await SendNotFoundAsync(ct); return; }

    product.Name = req.Name;
    product.Code = req.Code;
    product.Barcode = req.Barcode;
    product.Category = req.Category;
    product.Brand = req.Brand;
    product.SuggestedPrice = req.SuggestedPrice;
    await db.SaveChangesAsync(ct);

    await SendOkAsync(new ProductDto(
      product.Id, product.Name, product.Code, product.Barcode,
      product.Category, product.Brand, product.SuggestedPrice, product.IsActive, product.ImageUrl
    ), ct);
  }
}

public class ToggleProductActiveEndpoint(AppDbContext db) : EndpointWithoutRequest
{
  public override void Configure()
  {
    Patch("/api/fieldex/products/{id}/toggle-active");
    Claims("tenantId");
    Roles("Director", "Supervisor");
  }

  public override async Task HandleAsync(CancellationToken ct)
  {
    var tenantId = int.Parse(User.FindFirst("tenantId")!.Value);
    var id = Route<int>("id");

    var product = await db.Products.FirstOrDefaultAsync(p => p.Id == id && p.TenantId == tenantId, ct);
    if (product is null) { await SendNotFoundAsync(ct); return; }

    product.IsActive = !product.IsActive;
    await db.SaveChangesAsync(ct);
    await SendNoContentAsync(ct);
  }
}
```

- [ ] **Step 4: Build to check for warnings**

```bash
cd backend
dotnet build src/wonderd3v.Web/wonderd3v.Web.csproj -q
```

Expected: `Build succeeded` with 0 warnings. `TreatWarningsAsErrors=true` — fix any warning before continuing.

- [ ] **Step 5: Run tests to verify they pass**

```bash
cd backend
dotnet test tests/wonderd3v.FunctionalTests --filter "ProductEndpointTests" -q
```

Expected: `Passed! - Failed: 0, Passed: 7`

- [ ] **Step 6: Commit**

```bash
git add backend/src/wonderd3v.Web/FieldEx/Products/ProductEndpoints.cs \
        backend/tests/wonderd3v.FunctionalTests/ApiEndpoints/FieldEx/ProductEndpointTests.cs
git commit -m "feat: add Update and ToggleActive product endpoints with role restrictions"
```

---

## Task 2: Frontend — api.ts additions

**Files:**
- Modify: `frontend/src/lib/api.ts`

**Current Products section of api.ts:**
```ts
// Products
export const getProducts = () => api.get<Product[]>('/products')
export const createProduct = (data: Partial<Product>) => api.post<Product>('/products', data)
```

**Current `Product` interface:**
```ts
export interface Product {
  id: number; name: string; code: string; barcode?: string; category?: string
  brand?: string; suggestedPrice?: number; isActive: boolean; imageUrl?: string
}
```

- [ ] **Step 1: Update the Products section in api.ts**

Find the `// Products` section and replace it with:

```ts
// Products
export interface CreateProductPayload {
  name: string
  code: string
  barcode?: string
  category?: string
  brand?: string
  suggestedPrice?: number
}
export const getProducts = () => api.get<Product[]>('/products')
export const createProduct = (data: CreateProductPayload) => api.post<Product>('/products', data)
export const updateProduct = (id: number, data: CreateProductPayload) => api.put<Product>(`/products/${id}`, data)
export const toggleProductActive = (id: number) => api.patch(`/products/${id}/toggle-active`)
```

- [ ] **Step 2: Verify TypeScript compiles**

```bash
cd frontend
npm run build
```

Expected: build succeeds with no TypeScript errors.

- [ ] **Step 3: Commit**

```bash
git add frontend/src/lib/api.ts
git commit -m "feat: add updateProduct and toggleProductActive to api.ts"
```

---

## Task 3: Frontend — ProductsPage.tsx full CRUD UI

**Files:**
- Modify: `frontend/src/pages/ProductsPage.tsx`

- [ ] **Step 1: Replace ProductsPage.tsx**

Replace the full content of `frontend/src/pages/ProductsPage.tsx`:

```tsx
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { getProducts, createProduct, updateProduct, toggleProductActive, type Product, type CreateProductPayload } from '../lib/api'
import { useState } from 'react'
import { Search, Plus, Package, Pencil, X, ChevronDown } from 'lucide-react'
import { clsx } from 'clsx'

type ActiveFilter = 'all' | 'active' | 'inactive'

const catColors: Record<string, string> = {
  Bebidas: 'bg-sky-50 border-sky-200',
  Helados: 'bg-indigo-50 border-indigo-200',
  Energizantes: 'bg-amber-50 border-amber-200',
  Aceites: 'bg-orange-50 border-orange-200',
  Higiene: 'bg-emerald-50 border-emerald-200',
  Lácteos: 'bg-blue-50 border-blue-200',
}

export default function ProductsPage() {
  const [search, setSearch] = useState('')
  const [catFilter, setCatFilter] = useState('')
  const [activeFilter, setActiveFilter] = useState<ActiveFilter>('all')
  const [selectedId, setSelectedId] = useState<number | null>(null)
  const [showForm, setShowForm] = useState(false)
  const [editing, setEditing] = useState<Product | null>(null)

  const userRole = (JSON.parse(localStorage.getItem('user') || '{}') as { role?: string }).role ?? ''
  const canManage = userRole === 'Director' || userRole === 'Supervisor'

  const qc = useQueryClient()
  const { data = [], isLoading } = useQuery({
    queryKey: ['products'],
    queryFn: () => getProducts().then(r => r.data),
  })
  const selected = data.find(p => p.id === selectedId) ?? null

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

  const categories = [...new Set(data.map(p => p.category).filter(Boolean))] as string[]

  const filtered = data.filter(p => {
    const q = search.toLowerCase()
    const matchesSearch = !q || p.name.toLowerCase().includes(q) || p.code.toLowerCase().includes(q) || p.brand?.toLowerCase().includes(q)
    const matchesCat = !catFilter || p.category === catFilter
    const matchesActive = activeFilter === 'all' || (activeFilter === 'active' ? p.isActive : !p.isActive)
    return matchesSearch && matchesCat && matchesActive
  })

  return (
    <div className="flex h-full">
      <div className="flex-1 overflow-y-auto p-6 space-y-5">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-2xl font-bold text-gray-900">Productos</h1>
            <p className="text-gray-500 text-sm">{data.length} productos en catálogo</p>
          </div>
          {canManage && (
            <button
              onClick={() => { setShowForm(true); setEditing(null) }}
              className="flex items-center gap-2 px-4 py-2.5 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl text-sm font-semibold transition shadow-lg shadow-indigo-200"
            >
              <Plus size={16} /> Nuevo producto
            </button>
          )}
        </div>

        {(showForm || editing) && (
          <ProductForm
            key={editing ? `edit-${editing.id}` : 'create'}
            product={editing}
            onSubmit={(data) => {
              if (editing) updateMut.mutate({ id: editing.id, data })
              else createMut.mutate(data)
            }}
            onCancel={() => { setShowForm(false); setEditing(null) }}
            loading={createMut.isPending || updateMut.isPending}
          />
        )}

        <div className="flex flex-wrap gap-3 items-center">
          <div className="relative flex-1 min-w-48">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" size={16} />
            <input type="text" placeholder="Buscar por nombre, código o marca..."
              value={search} onChange={e => setSearch(e.target.value)}
              className="w-full pl-9 pr-4 py-2.5 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500 bg-white"
            />
          </div>
          <div className="relative">
            <select value={catFilter} onChange={e => setCatFilter(e.target.value)}
              className="px-3 py-2.5 pr-8 border border-gray-200 rounded-xl text-sm focus:outline-none bg-white text-gray-700 appearance-none">
              <option value="">Todas las categorías</option>
              {categories.map(c => <option key={c} value={c}>{c}</option>)}
            </select>
            <ChevronDown size={14} className="absolute right-2.5 top-1/2 -translate-y-1/2 text-gray-400 pointer-events-none" />
          </div>
        </div>

        <div className="flex gap-2">
          {(['all', 'active', 'inactive'] as ActiveFilter[]).map(f => (
            <button key={f} onClick={() => setActiveFilter(f)}
              className={clsx('px-3 py-1.5 rounded-full text-xs font-medium transition',
                activeFilter === f ? 'bg-indigo-600 text-white' : 'bg-white border border-gray-200 text-gray-600 hover:bg-gray-50')}>
              {f === 'all' ? 'Todos' : f === 'active' ? 'Activos' : 'Inactivos'}
            </button>
          ))}
        </div>

        {isLoading ? (
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-4">
            {[...Array(10)].map((_, i) => <div key={i} className="h-40 bg-gray-100 rounded-xl animate-pulse" />)}
          </div>
        ) : (
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-4">
            {filtered.map(product => (
              <button
                key={product.id}
                onClick={() => setSelectedId(selectedId === product.id ? null : product.id)}
                className={clsx(
                  'bg-white border rounded-xl p-4 hover:shadow-md transition text-left',
                  selectedId === product.id
                    ? 'border-indigo-300 shadow-md shadow-indigo-50'
                    : (catColors[product.category ?? ''] ?? 'border-gray-100'),
                  !product.isActive && 'opacity-60'
                )}
              >
                <div className="w-12 h-12 bg-gray-100 rounded-xl flex items-center justify-center mb-3">
                  <Package size={24} className="text-gray-400" />
                </div>
                <p className="font-semibold text-gray-900 text-sm leading-tight">{product.name}</p>
                <p className="text-xs text-gray-400 mt-0.5">{product.brand}</p>
                <div className="flex items-center justify-between mt-3 flex-wrap gap-1">
                  <span className="text-xs px-2 py-0.5 bg-gray-100 text-gray-600 rounded-full">{product.category}</span>
                  {product.suggestedPrice != null && (
                    <span className="text-sm font-bold text-indigo-600">${product.suggestedPrice.toFixed(0)}</span>
                  )}
                </div>
                <div className="flex items-center justify-between mt-1">
                  <p className="text-xs text-gray-400">#{product.code}</p>
                  {!product.isActive && (
                    <span className="text-xs px-1.5 py-0.5 bg-gray-200 text-gray-500 rounded-full">Inactivo</span>
                  )}
                </div>
              </button>
            ))}
            {filtered.length === 0 && (
              <div className="col-span-5 text-center py-12 text-gray-400">
                <p>No se encontraron productos</p>
              </div>
            )}
          </div>
        )}
      </div>

      {selected && (
        <div className="w-80 border-l bg-white p-6 overflow-y-auto flex-shrink-0">
          <div className="mb-4">
            <h2 className="font-bold text-gray-900 text-lg leading-tight">{selected.name}</h2>
            {selected.brand && <p className="text-sm text-gray-500 mt-0.5">{selected.brand}</p>}
          </div>

          <div className="space-y-4">
            <DetailRow label="Código" value={selected.code} />
            {selected.barcode && <DetailRow label="Código de barras" value={selected.barcode} />}
            {selected.category && <DetailRow label="Categoría" value={selected.category} />}
            {selected.suggestedPrice != null && (
              <DetailRow label="Precio sugerido" value={`$${selected.suggestedPrice.toFixed(2)}`} />
            )}
            <div>
              <p className="text-xs font-medium text-gray-400 uppercase tracking-wide">Estado</p>
              <span className={clsx('inline-flex items-center text-xs px-2.5 py-1 rounded-full font-medium mt-0.5',
                selected.isActive ? 'bg-emerald-100 text-emerald-700' : 'bg-gray-100 text-gray-500')}>
                {selected.isActive ? 'Activo' : 'Inactivo'}
              </span>
            </div>
          </div>

          {canManage && (
            <button
              onClick={() => { setEditing(selected); setShowForm(false) }}
              className="mt-6 w-full py-2.5 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl text-sm font-semibold transition flex items-center justify-center gap-2"
            >
              <Pencil size={14} /> Editar producto
            </button>
          )}
          {canManage && (
            <button
              onClick={() => toggleMut.mutate(selected.id)}
              disabled={toggleMut.isPending}
              className={clsx(
                'mt-2 w-full py-2.5 rounded-xl text-sm font-medium transition disabled:opacity-50',
                selected.isActive
                  ? 'bg-red-50 hover:bg-red-100 text-red-600'
                  : 'bg-emerald-50 hover:bg-emerald-100 text-emerald-700'
              )}
            >
              {selected.isActive ? 'Desactivar' : 'Reactivar'}
            </button>
          )}
          <button
            onClick={() => setSelectedId(null)}
            className="mt-2 w-full py-2.5 bg-gray-100 hover:bg-gray-200 text-gray-700 rounded-xl text-sm font-medium transition"
          >
            Cerrar
          </button>
        </div>
      )}
    </div>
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

function ProductForm({ product, onSubmit, onCancel, loading }: {
  product: Product | null
  onSubmit: (data: CreateProductPayload) => void
  onCancel: () => void
  loading: boolean
}) {
  const [form, setForm] = useState({
    name: product?.name ?? '',
    code: product?.code ?? '',
    barcode: product?.barcode ?? '',
    category: product?.category ?? '',
    brand: product?.brand ?? '',
    suggestedPrice: product?.suggestedPrice?.toString() ?? '',
  })

  const set = (k: keyof typeof form, v: string) => setForm(f => ({ ...f, [k]: v }))

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    onSubmit({
      name: form.name,
      code: form.code,
      barcode: form.barcode || undefined,
      category: form.category || undefined,
      brand: form.brand || undefined,
      suggestedPrice: form.suggestedPrice ? Number(form.suggestedPrice) : undefined,
    })
  }

  return (
    <form onSubmit={handleSubmit} className="bg-white rounded-xl border border-indigo-200 shadow-sm p-5">
      <div className="flex items-center justify-between mb-4">
        <h3 className="font-bold text-gray-900">{product ? 'Editar producto' : 'Nuevo producto'}</h3>
        <button type="button" onClick={onCancel} className="p-1.5 text-gray-400 hover:text-gray-600 rounded-lg">
          <X size={16} />
        </button>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <div>
          <label className="block text-xs font-medium text-gray-500 mb-1">Nombre *</label>
          <input required type="text" value={form.name} onChange={e => set('name', e.target.value)}
            className="w-full px-3 py-2 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500" />
        </div>
        <div>
          <label className="block text-xs font-medium text-gray-500 mb-1">Código *</label>
          <input required type="text" value={form.code} onChange={e => set('code', e.target.value)}
            className="w-full px-3 py-2 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500" />
        </div>
        <div>
          <label className="block text-xs font-medium text-gray-500 mb-1">Marca</label>
          <input type="text" value={form.brand} onChange={e => set('brand', e.target.value)}
            className="w-full px-3 py-2 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500" />
        </div>
        <div>
          <label className="block text-xs font-medium text-gray-500 mb-1">Categoría</label>
          <input type="text" value={form.category} onChange={e => set('category', e.target.value)}
            className="w-full px-3 py-2 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500" />
        </div>
        <div>
          <label className="block text-xs font-medium text-gray-500 mb-1">Código de barras</label>
          <input type="text" value={form.barcode} onChange={e => set('barcode', e.target.value)}
            className="w-full px-3 py-2 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500" />
        </div>
        <div>
          <label className="block text-xs font-medium text-gray-500 mb-1">Precio sugerido</label>
          <input type="number" min="0" step="0.01" value={form.suggestedPrice} onChange={e => set('suggestedPrice', e.target.value)}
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
          {loading ? 'Guardando...' : product ? 'Guardar cambios' : 'Crear producto'}
        </button>
      </div>
    </form>
  )
}
```

- [ ] **Step 2: Verify TypeScript compiles**

```bash
cd frontend
npm run build
```

Expected: build succeeds with 0 TypeScript errors.

- [ ] **Step 3: Commit**

```bash
git add frontend/src/pages/ProductsPage.tsx
git commit -m "feat: add Create/Edit/Deactivate/Reactivate UI and detail panel to ProductsPage"
```
