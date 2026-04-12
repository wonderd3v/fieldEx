import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { getProducts, createProduct, updateProduct, toggleProductActive, type Product, type CreateProductPayload } from '../lib/api'
import { useState, useMemo } from 'react'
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

  const canManage = useMemo(() => {
    try {
      const user = JSON.parse(localStorage.getItem('user') || '{}') as { role?: string }
      return user.role === 'Director' || user.role === 'Supervisor'
    } catch {
      return false
    }
  }, [])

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

interface ProductFormProps {
  product: Product | null
  onSubmit: (data: CreateProductPayload) => void
  onCancel: () => void
  loading: boolean
}

function ProductForm({ product, onSubmit, onCancel, loading }: ProductFormProps) {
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
    const parsedPrice = parseFloat(form.suggestedPrice)
    onSubmit({
      name: form.name,
      code: form.code,
      barcode: form.barcode || undefined,
      category: form.category || undefined,
      brand: form.brand || undefined,
      suggestedPrice: form.suggestedPrice !== '' && !isNaN(parsedPrice) ? parsedPrice : undefined,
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
