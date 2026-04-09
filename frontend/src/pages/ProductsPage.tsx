import { useQuery } from '@tanstack/react-query'
import { getProducts } from '../lib/api'
import { useState } from 'react'
import { Search, Plus, Package } from 'lucide-react'

export default function ProductsPage() {
  const { data = [], isLoading } = useQuery({ queryKey: ['products'], queryFn: () => getProducts().then(r => r.data) })
  const [search, setSearch] = useState('')
  const [catFilter, setCatFilter] = useState('')

  const categories = [...new Set(data.map(p => p.category).filter(Boolean))] as string[]

  const filtered = data.filter(p => {
    const q = search.toLowerCase()
    return (!q || p.name.toLowerCase().includes(q) || p.code.toLowerCase().includes(q) || p.brand?.toLowerCase().includes(q)) &&
      (!catFilter || p.category === catFilter)
  })

  const catColors: Record<string, string> = {
    Bebidas: 'bg-sky-50 border-sky-200',
    Helados: 'bg-indigo-50 border-indigo-200',
    Energizantes: 'bg-amber-50 border-amber-200',
    Aceites: 'bg-orange-50 border-orange-200',
    Higiene: 'bg-emerald-50 border-emerald-200',
    Lácteos: 'bg-blue-50 border-blue-200',
  }

  return (
    <div className="p-6 space-y-5">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Productos</h1>
          <p className="text-gray-500 text-sm">{data.length} productos en catálogo</p>
        </div>
        <button className="flex items-center gap-2 px-4 py-2.5 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl text-sm font-semibold transition shadow-lg shadow-indigo-200">
          <Plus size={16} /> Nuevo producto
        </button>
      </div>

      <div className="flex gap-3">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" size={16} />
          <input type="text" placeholder="Buscar por nombre, código o marca..."
            value={search} onChange={e => setSearch(e.target.value)}
            className="w-full pl-9 pr-4 py-2.5 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500 bg-white"
          />
        </div>
        <select value={catFilter} onChange={e => setCatFilter(e.target.value)}
          className="px-3 py-2.5 border border-gray-200 rounded-xl text-sm focus:outline-none bg-white text-gray-700">
          <option value="">Todas las categorías</option>
          {categories.map(c => <option key={c} value={c}>{c}</option>)}
        </select>
      </div>

      {isLoading ? (
        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-4">
          {[...Array(10)].map((_, i) => <div key={i} className="h-40 bg-gray-100 rounded-xl animate-pulse" />)}
        </div>
      ) : (
        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-4">
          {filtered.map(product => (
            <div key={product.id} className={`bg-white border rounded-xl p-4 hover:shadow-md transition cursor-pointer ${catColors[product.category ?? ''] ?? 'border-gray-100'}`}>
              <div className="w-12 h-12 bg-gray-100 rounded-xl flex items-center justify-center mb-3">
                <Package size={24} className="text-gray-400" />
              </div>
              <p className="font-semibold text-gray-900 text-sm leading-tight">{product.name}</p>
              <p className="text-xs text-gray-400 mt-0.5">{product.brand}</p>
              <div className="flex items-center justify-between mt-3">
                <span className="text-xs px-2 py-0.5 bg-gray-100 text-gray-600 rounded-full">{product.category}</span>
                {product.suggestedPrice && (
                  <span className="text-sm font-bold text-indigo-600">
                    ${product.suggestedPrice?.toFixed(0)}
                  </span>
                )}
              </div>
              <p className="text-xs text-gray-400 mt-1">#{product.code}</p>
            </div>
          ))}
          {filtered.length === 0 && (
            <div className="col-span-5 text-center py-12 text-gray-400">
              <p>No se encontraron productos</p>
            </div>
          )}
        </div>
      )}
    </div>
  )
}
