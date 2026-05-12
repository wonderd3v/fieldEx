import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { getUsers, createUser, updateUser, type FieldUser, ROLE_LABELS } from '../lib/api'
import { Search, Plus, Wifi, WifiOff, Pencil, X } from 'lucide-react'
import { useState } from 'react'
import { clsx } from 'clsx'
import { getUser } from '../lib/auth'

const ROLE_CONFIG = {
  Director: { color: 'bg-purple-100 text-purple-700' },
  Supervisor: { color: 'bg-indigo-100 text-indigo-700' },
  Promoter: { color: 'bg-sky-100 text-sky-700' },
}

export default function UsersPage() {
  const qc = useQueryClient()
  const currentUser = getUser()
  const { data = [], isLoading } = useQuery({ queryKey: ['users'], queryFn: () => getUsers().then(r => r.data) })

  const [search, setSearch] = useState('')
  const [roleFilter, setRoleFilter] = useState('')
  const [showForm, setShowForm] = useState(false)
  const [editing, setEditing] = useState<FieldUser | null>(null)

  const createMut = useMutation({
    mutationFn: createUser,
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['users'] }); setShowForm(false) },
  })
  const updateMut = useMutation({
    mutationFn: ({ id, data }: { id: number; data: Parameters<typeof updateUser>[1] }) => updateUser(id, data),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['users'] }); setEditing(null) },
  })

  const filtered = data.filter(u => {
    const q = search.toLowerCase()
    return (!q || u.name.toLowerCase().includes(q) || u.username.toLowerCase().includes(q)) &&
      (!roleFilter || u.role === roleFilter)
  })

  const onlineCount = data.filter(u => u.isOnline).length
  const supervisors = data.filter(u => u.role === 'Supervisor' || u.role === 'Director')

  return (
    <div className="flex flex-col h-full overflow-hidden">
      {/* Header */}
      <div className="p-6 pb-4 border-b bg-white flex-shrink-0">
        <div className="flex items-center justify-between mb-4">
          <div>
            <h1 className="text-2xl font-bold text-gray-900">Equipo de Campo</h1>
            <p className="text-gray-500 text-sm">
              {data.length} colaboradores · <span className="text-emerald-600 font-medium">{onlineCount} en línea</span>
            </p>
          </div>
          <button
            onClick={() => { setShowForm(true); setEditing(null) }}
            className="flex items-center gap-2 px-4 py-2.5 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl text-sm font-semibold transition shadow-lg shadow-indigo-200"
          >
            <Plus size={16} /> Nuevo colaborador
          </button>
        </div>
        <div className="flex gap-3">
          <div className="relative flex-1">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" size={16} />
            <input type="text" placeholder="Buscar por nombre o usuario..."
              value={search} onChange={e => setSearch(e.target.value)}
              className="w-full pl-9 pr-4 py-2.5 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500 bg-white"
            />
          </div>
          <select value={roleFilter} onChange={e => setRoleFilter(e.target.value)}
            className="px-3 py-2.5 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500 bg-white text-gray-700">
            <option value="">Todos los roles</option>
            {['Director', 'Supervisor', 'Promoter'].map(r => (
              <option key={r} value={r}>{ROLE_LABELS[r] ?? r}</option>
            ))}
          </select>
        </div>
      </div>

      {/* Inline form */}
      {(showForm || editing) && (
        <div className="p-4 border-b bg-white flex-shrink-0">
          <UserForm
            key={editing ? `edit-${editing.id}` : 'create'}
            user={editing}
            supervisors={supervisors}
            callerRole={currentUser?.role ?? ''}
            onSubmit={(data) => {
              if (editing) {
                updateMut.mutate({ id: editing.id, data: {
                  name: data.name, email: data.email, phone: data.phone,
                  role: data.role, status: data.status!, supervisorId: data.supervisorId,
                }})
              } else {
                createUser({ ...data, password: data.password! })
                  .then(() => { qc.invalidateQueries({ queryKey: ['users'] }); setShowForm(false) })
              }
            }}
            onCancel={() => { setShowForm(false); setEditing(null) }}
            loading={createMut.isPending || updateMut.isPending}
            error={createMut.error || updateMut.error}
          />
        </div>
      )}

      {/* List */}
      <div className="flex-1 overflow-y-auto p-6">
        {isLoading ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {[...Array(6)].map((_, i) => <div key={i} className="h-40 bg-gray-100 rounded-2xl animate-pulse" />)}
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {filtered.map(user => (
              <UserCard key={user.id} user={user} onEdit={() => { setEditing(user); setShowForm(false) }} />
            ))}
            {filtered.length === 0 && (
              <div className="col-span-3 text-center py-12 text-gray-400">
                <p>No se encontraron colaboradores</p>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  )
}

function UserCard({ user, onEdit }: { user: FieldUser; onEdit: () => void }) {
  const rc = ROLE_CONFIG[user.role as keyof typeof ROLE_CONFIG] ?? ROLE_CONFIG.Promoter
  const completionRate = user.todayVisits > 0 ? (user.todayCompleted / user.todayVisits) * 100 : 0
  const initials = user.name.split(' ').map(n => n[0]).join('').substring(0, 2).toUpperCase()

  return (
    <div className="bg-white rounded-2xl border border-gray-100 p-5 hover:shadow-md transition-shadow">
      <div className="flex items-start justify-between mb-4">
        <div className="flex items-center gap-3">
          <div className="relative">
            <div className="w-11 h-11 bg-gradient-to-br from-indigo-400 to-purple-500 rounded-xl flex items-center justify-center text-white font-bold text-sm">
              {initials}
            </div>
            <div className={clsx('absolute -bottom-0.5 -right-0.5 w-3.5 h-3.5 rounded-full border-2 border-white',
              user.isOnline ? 'bg-emerald-500' : 'bg-gray-300')} />
          </div>
          <div className="min-w-0">
            <p className="font-semibold text-gray-900 truncate">{user.name}</p>
            <p className="text-xs text-gray-400">@{user.username}</p>
          </div>
        </div>
        <div className="flex items-center gap-2 flex-shrink-0">
          <div className="flex items-center gap-1">
            {user.isOnline ? <Wifi size={14} className="text-emerald-500" /> : <WifiOff size={14} className="text-gray-300" />}
            <span className={clsx('text-xs font-medium', user.isOnline ? 'text-emerald-600' : 'text-gray-400')}>
              {user.isOnline ? 'Online' : 'Offline'}
            </span>
          </div>
          <button
            onClick={onEdit}
            className="p-1.5 text-gray-400 hover:text-indigo-600 hover:bg-indigo-50 rounded-lg transition"
          >
            <Pencil size={14} />
          </button>
        </div>
      </div>

      <div className="flex items-center gap-2 mb-4">
        <span className={clsx('text-xs px-2.5 py-1 rounded-full font-medium', rc.color)}>{ROLE_LABELS[user.role] ?? user.role}</span>
        {user.status !== 'Active' && (
          <span className="text-xs px-2.5 py-1 rounded-full bg-red-100 text-red-600 font-medium">Inactivo</span>
        )}
      </div>

      {user.role === 'Promoter' && (
        <div className="space-y-2">
          <div className="flex justify-between text-xs">
            <span className="text-gray-500">Visitas hoy</span>
            <span className="font-semibold text-gray-700">{user.todayCompleted}/{user.todayVisits}</span>
          </div>
          <div className="h-1.5 bg-gray-100 rounded-full overflow-hidden">
            <div className={clsx('h-full rounded-full transition-all',
              completionRate >= 80 ? 'bg-emerald-500' : completionRate >= 50 ? 'bg-amber-500' : 'bg-red-400')}
              style={{ width: `${completionRate}%` }} />
          </div>
        </div>
      )}

      {user.supervisorName && (
        <p className="text-xs text-gray-400 mt-3">Supervisor: {user.supervisorName}</p>
      )}
      {user.phone && (
        <p className="text-xs text-gray-400 mt-1">{user.phone}</p>
      )}
    </div>
  )
}

type UserFormData = {
  name: string; email: string; username: string
  password?: string; role: string; phone?: string
  supervisorId?: number; status?: string
}

function UserForm({ user, supervisors, callerRole, onSubmit, onCancel, loading, error }: {
  user: FieldUser | null
  supervisors: FieldUser[]
  callerRole: string
  onSubmit: (data: UserFormData) => void
  onCancel: () => void
  loading: boolean
  error?: unknown
}) {
  const [form, setForm] = useState<UserFormData>({
    name: user?.name ?? '',
    email: user?.email ?? '',
    username: user?.username ?? '',
    password: '',
    role: user?.role ?? 'Promoter',
    phone: user?.phone ?? '',
    supervisorId: user?.supervisorId ?? undefined,
    status: user?.status ?? 'Active',
  })

  const set = <K extends keyof UserFormData>(k: K, v: UserFormData[K]) =>
    setForm(f => ({ ...f, [k]: v }))

  const availableRoles = callerRole === 'Director'
    ? ['Director', 'Supervisor', 'Promoter']
    : ['Supervisor', 'Promoter']

  function getApiError(err: unknown): string {
    const e = err as { response?: { data?: { errors?: { message: string }[] } } }
    return e?.response?.data?.errors?.[0]?.message ?? 'Error al guardar. Intenta de nuevo.'
  }

  return (
    <form
      onSubmit={e => { e.preventDefault(); onSubmit(form) }}
      className="bg-white rounded-xl border border-indigo-200 shadow-sm p-5"
    >
      <div className="flex items-center justify-between mb-4">
        <h3 className="font-bold text-gray-900">{user ? 'Editar colaborador' : 'Nuevo colaborador'}</h3>
        <button type="button" onClick={onCancel} className="p-1.5 text-gray-400 hover:text-gray-600 rounded-lg">
          <X size={16} />
        </button>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
        <div>
          <label className="block text-xs font-medium text-gray-500 mb-1">Nombre completo *</label>
          <input required value={form.name} onChange={e => set('name', e.target.value)}
            className="w-full px-3 py-2 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
            placeholder="Ana Rodríguez" />
        </div>
        <div>
          <label className="block text-xs font-medium text-gray-500 mb-1">Email *</label>
          <input required type="email" value={form.email} onChange={e => set('email', e.target.value)}
            className="w-full px-3 py-2 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
            placeholder="ana@empresa.com" />
        </div>
        <div>
          <label className="block text-xs font-medium text-gray-500 mb-1">Usuario *</label>
          <input required value={form.username} onChange={e => set('username', e.target.value)}
            disabled={!!user}
            className="w-full px-3 py-2 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500 disabled:bg-gray-50 disabled:text-gray-400"
            placeholder="ana.rodriguez" />
        </div>
        {!user && (
          <div>
            <label className="block text-xs font-medium text-gray-500 mb-1">Contraseña *</label>
            <input required type="password" value={form.password} onChange={e => set('password', e.target.value)}
              className="w-full px-3 py-2 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
              placeholder="••••••••" />
          </div>
        )}
        <div>
          <label className="block text-xs font-medium text-gray-500 mb-1">Rol *</label>
          <select value={form.role} onChange={e => set('role', e.target.value)}
            className="w-full px-3 py-2 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500 bg-white">
            {availableRoles.map(r => <option key={r} value={r}>{ROLE_LABELS[r] ?? r}</option>)}
          </select>
        </div>
        <div>
          <label className="block text-xs font-medium text-gray-500 mb-1">Teléfono</label>
          <input value={form.phone ?? ''} onChange={e => set('phone', e.target.value)}
            className="w-full px-3 py-2 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
            placeholder="+1 809 000 0000" />
        </div>
        {form.role === 'Promoter' && (
          <div>
            <label className="block text-xs font-medium text-gray-500 mb-1">Supervisor</label>
            <select
              value={form.supervisorId ?? ''}
              onChange={e => set('supervisorId', e.target.value ? Number(e.target.value) : undefined)}
              className="w-full px-3 py-2 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500 bg-white"
            >
              <option value="">Sin supervisor</option>
              {supervisors.map(s => <option key={s.id} value={s.id}>{s.name}</option>)}
            </select>
          </div>
        )}
        {user && (
          <div>
            <label className="block text-xs font-medium text-gray-500 mb-1">Estado</label>
            <select value={form.status} onChange={e => set('status', e.target.value)}
              className="w-full px-3 py-2 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500 bg-white">
              <option value="Active">Activo</option>
              <option value="Inactive">Inactivo</option>
              <option value="OnLeave">De baja</option>
            </select>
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
          {loading ? 'Guardando...' : user ? 'Guardar cambios' : 'Crear colaborador'}
        </button>
      </div>
    </form>
  )
}
