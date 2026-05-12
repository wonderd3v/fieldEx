import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { listTenants, createTenant, updateTenant, deleteTenant, type TenantManagement } from '../lib/api'
import { useState } from 'react'
import { Navigate } from 'react-router-dom'
import { Plus, Building2, Pencil, X, CheckCircle, XCircle } from 'lucide-react'
import { clsx } from 'clsx'
import { getUser } from '../lib/auth'

export default function TenantsPage() {
  const user = getUser()
  const qc = useQueryClient()
  const { data = [], isLoading } = useQuery({
    queryKey: ['tenants-management'],
    queryFn: () => listTenants().then(r => r.data),
  })

  const [selectedId, setSelectedId] = useState<number | null>(null)
  const [showForm, setShowForm] = useState(false)
  const [editing, setEditing] = useState<TenantManagement | null>(null)

  const createMut = useMutation({
    mutationFn: createTenant,
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['tenants-management'] }); setShowForm(false) },
  })

  const updateMut = useMutation({
    mutationFn: ({ id, data }: { id: number; data: { name: string; slug: string; maxCheckInDistanceMeters: number } }) =>
      updateTenant(id, data),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['tenants-management'] }); setEditing(null) },
  })

  const deleteMut = useMutation({
    mutationFn: deleteTenant,
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['tenants-management'] }); setSelectedId(null) },
  })

  if (user?.role !== 'Director') return <Navigate to="/dashboard" replace />

  const selected = data.find(t => t.id === selectedId) ?? null

  return (
    <div className="flex h-full">
      {/* Left column */}
      <div className="flex-1 flex flex-col overflow-hidden">
        {/* Header */}
        <div className="p-6 pb-4 border-b bg-white">
          <div className="flex items-center justify-between mb-2">
            <div>
              <h1 className="text-2xl font-bold text-gray-900">Tenants</h1>
              <p className="text-gray-500 text-sm">{data.length} empresas registradas</p>
            </div>
            <button
              onClick={() => { setShowForm(true); setEditing(null) }}
              className="flex items-center gap-2 px-4 py-2.5 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl text-sm font-semibold transition shadow-lg shadow-indigo-200"
            >
              <Plus size={16} /> Nuevo tenant
            </button>
          </div>
        </div>

        {/* Inline Create/Edit form */}
        {(showForm || editing) && (
          <div className="p-4 border-b bg-white">
            <TenantForm
              key={editing ? `edit-${editing.id}` : 'create'}
              tenant={editing}
              onSubmit={(data) => {
                if (editing) {
                  updateMut.mutate({ id: editing.id, data: {
                    name: data.name,
                    slug: data.slug,
                    maxCheckInDistanceMeters: data.maxCheckInDistanceMeters,
                  }})
                } else {
                  createMut.mutate({ name: data.name, slug: data.slug })
                }
              }}
              onCancel={() => { setShowForm(false); setEditing(null) }}
              loading={createMut.isPending || updateMut.isPending}
              error={createMut.error || updateMut.error}
            />
          </div>
        )}

        {/* List */}
        <div className="flex-1 overflow-y-auto p-4">
          {isLoading ? (
            <div className="space-y-3">
              {[...Array(4)].map((_, i) => <div key={i} className="h-16 bg-gray-100 rounded-xl animate-pulse" />)}
            </div>
          ) : (
            <div className="space-y-2">
              {data.map(tenant => {
                const isSelected = selectedId === tenant.id
                return (
                  <button
                    key={tenant.id}
                    onClick={() => setSelectedId(isSelected ? null : tenant.id)}
                    className={clsx(
                      'w-full text-left p-4 bg-white rounded-xl border transition-all duration-150',
                      isSelected ? 'border-indigo-300 shadow-md shadow-indigo-50' : 'border-gray-100 hover:border-gray-200 hover:shadow-sm'
                    )}
                  >
                    <div className="flex items-center justify-between gap-3">
                      <div className="flex items-center gap-3">
                        <div className="w-9 h-9 bg-indigo-100 rounded-xl flex items-center justify-center flex-shrink-0">
                          <Building2 size={18} className="text-indigo-600" />
                        </div>
                        <div>
                          <div className="flex items-center gap-2">
                            <span className="font-semibold text-gray-900">{tenant.name}</span>
                            <span className="text-xs text-gray-400">/{tenant.slug}</span>
                          </div>
                          <p className="text-xs text-gray-500 mt-0.5">
                            Check-in max: {tenant.maxCheckInDistanceMeters}m
                          </p>
                        </div>
                      </div>
                      <div className="flex-shrink-0">
                        {tenant.isActive ? (
                          <span className="flex items-center gap-1 text-xs px-2 py-1 rounded-full bg-emerald-100 text-emerald-700 font-medium">
                            <CheckCircle size={12} /> Activo
                          </span>
                        ) : (
                          <span className="flex items-center gap-1 text-xs px-2 py-1 rounded-full bg-red-100 text-red-700 font-medium">
                            <XCircle size={12} /> Inactivo
                          </span>
                        )}
                      </div>
                    </div>
                  </button>
                )
              })}
              {data.length === 0 && (
                <div className="text-center py-12 text-gray-400">
                  <Building2 size={40} className="mx-auto mb-3 opacity-30" />
                  <p>No hay tenants registrados</p>
                </div>
              )}
            </div>
          )}
        </div>
      </div>

      {/* Detail panel */}
      {selected && (
        <div className="w-80 border-l bg-white p-6 overflow-y-auto flex-shrink-0">
          <h2 className="font-bold text-gray-900 text-lg mb-1">{selected.name}</h2>
          <p className="text-sm text-gray-500 mb-4">/{selected.slug}</p>

          <div className="space-y-4">
            <InfoRow label="Estado" value={selected.isActive ? 'Activo' : 'Inactivo'} />
            <InfoRow label="Slug" value={selected.slug} />
            <InfoRow label="Check-in máximo" value={`${selected.maxCheckInDistanceMeters} metros`} />
            <InfoRow label="Creado" value={new Date(selected.createdAt).toLocaleDateString('es-DO', { day: '2-digit', month: 'short', year: 'numeric' })} />
          </div>

          <button
            onClick={() => { setEditing(selected); setShowForm(false) }}
            className="mt-6 w-full py-2.5 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl text-sm font-semibold transition flex items-center justify-center gap-2"
          >
            <Pencil size={14} /> Editar tenant
          </button>
          {selected.isActive && (
            <button
              onClick={() => { if (confirm(`¿Desactivar "${selected.name}"?`)) deleteMut.mutate(selected.id) }}
              disabled={deleteMut.isPending}
              className="mt-2 w-full py-2.5 bg-red-50 hover:bg-red-100 text-red-600 rounded-xl text-sm font-medium transition disabled:opacity-50"
            >
              Desactivar tenant
            </button>
          )}
          <button onClick={() => setSelectedId(null)} className="mt-2 w-full py-2.5 bg-gray-100 hover:bg-gray-200 text-gray-700 rounded-xl text-sm font-medium transition">
            Cerrar
          </button>
        </div>
      )}
    </div>
  )
}

function getApiError(err: unknown): string {
  const e = err as { response?: { data?: { errors?: { message: string }[] } } }
  return e?.response?.data?.errors?.[0]?.message ?? 'Error al guardar. Verifica los datos e intenta de nuevo.'
}

function InfoRow({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <p className="text-xs font-medium text-gray-400 uppercase tracking-wide">{label}</p>
      <p className="text-sm text-gray-900 mt-0.5">{value}</p>
    </div>
  )
}

function TenantForm({ tenant, onSubmit, onCancel, loading, error }: {
  tenant: TenantManagement | null
  onSubmit: (data: { name: string; slug: string; maxCheckInDistanceMeters: number }) => void
  onCancel: () => void
  loading: boolean
  error?: unknown
}) {
  const [form, setForm] = useState({
    name: tenant?.name ?? '',
    slug: tenant?.slug ?? '',
    maxCheckInDistanceMeters: tenant?.maxCheckInDistanceMeters?.toString() ?? '200',
  })

  const set = (k: string, v: string) => setForm(f => ({ ...f, [k]: v }))

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    onSubmit({
      name: form.name,
      slug: form.slug,
      maxCheckInDistanceMeters: Number(form.maxCheckInDistanceMeters),
    })
  }

  return (
    <form onSubmit={handleSubmit} className="bg-white rounded-xl border border-indigo-200 shadow-sm p-5">
      <div className="flex items-center justify-between mb-4">
        <h3 className="font-bold text-gray-900">{tenant ? 'Editar tenant' : 'Nuevo tenant'}</h3>
        <button type="button" onClick={onCancel} className="p-1.5 text-gray-400 hover:text-gray-600 rounded-lg">
          <X size={16} />
        </button>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <div>
          <label className="block text-xs font-medium text-gray-500 mb-1">Nombre *</label>
          <input required value={form.name} onChange={e => set('name', e.target.value)}
            className="w-full px-3 py-2 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
            placeholder="Bepensa Dominicana" />
        </div>
        <div>
          <label className="block text-xs font-medium text-gray-500 mb-1">Slug *</label>
          <input required value={form.slug} onChange={e => set('slug', e.target.value)}
            className="w-full px-3 py-2 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
            placeholder="bepensa" />
        </div>
        {tenant && (
          <div>
            <label className="block text-xs font-medium text-gray-500 mb-1">Check-in máximo (metros)</label>
            <input type="number" min={50} max={5000} value={form.maxCheckInDistanceMeters}
              onChange={e => set('maxCheckInDistanceMeters', e.target.value)}
              className="w-full px-3 py-2 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
              placeholder="200" />
          </div>
        )}
      </div>

      {!!error && (
        <p className="mt-3 text-sm text-red-600 bg-red-50 border border-red-200 rounded-xl px-3 py-2">
          {getApiError(error)}
        </p>
      )}

      <div className="flex justify-end gap-2 mt-4">
        <button type="button" onClick={onCancel}
          className="px-4 py-2 text-sm font-medium text-gray-700 bg-gray-100 hover:bg-gray-200 rounded-xl transition">
          Cancelar
        </button>
        <button type="submit" disabled={loading}
          className="px-4 py-2 text-sm font-semibold text-white bg-indigo-600 hover:bg-indigo-700 rounded-xl transition disabled:opacity-50">
          {loading ? 'Guardando...' : tenant ? 'Guardar cambios' : 'Crear tenant'}
        </button>
      </div>
    </form>
  )
}
