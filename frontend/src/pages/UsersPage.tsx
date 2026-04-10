import { useQuery } from '@tanstack/react-query'
import { getUsers, type FieldUser, ROLE_LABELS } from '../lib/api'
import { Search, Plus, Wifi, WifiOff } from 'lucide-react'
import { useState } from 'react'
import { clsx } from 'clsx'

const ROLE_CONFIG = {
  Director: { label: 'Director', color: 'bg-purple-100 text-purple-700' },
  Supervisor: { label: 'Supervisor', color: 'bg-indigo-100 text-indigo-700' },
  Promoter: { label: 'Promotor', color: 'bg-sky-100 text-sky-700' },
}

export default function UsersPage() {
  const { data = [], isLoading } = useQuery({ queryKey: ['users'], queryFn: () => getUsers().then(r => r.data) })
  const [search, setSearch] = useState('')
  const [roleFilter, setRoleFilter] = useState('')

  const filtered = data.filter(u => {
    const q = search.toLowerCase()
    return (!q || u.name.toLowerCase().includes(q) || u.username.toLowerCase().includes(q)) &&
      (!roleFilter || u.role === roleFilter)
  })

  const onlineCount = data.filter(u => u.isOnline).length

  return (
    <div className="p-6 space-y-5">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Equipo de Campo</h1>
          <p className="text-gray-500 text-sm">
            {data.length} colaboradores · <span className="text-emerald-600 font-medium">{onlineCount} en línea</span>
          </p>
        </div>
        <button className="flex items-center gap-2 px-4 py-2.5 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl text-sm font-semibold transition shadow-lg shadow-indigo-200">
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

      {isLoading ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {[...Array(6)].map((_, i) => <div key={i} className="h-40 bg-gray-100 rounded-2xl animate-pulse" />)}
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {filtered.map(user => (
            <UserCard key={user.id} user={user} />
          ))}
          {filtered.length === 0 && (
            <div className="col-span-3 text-center py-12 text-gray-400">
              <p>No se encontraron colaboradores</p>
            </div>
          )}
        </div>
      )}
    </div>
  )
}

function UserCard({ user }: { user: FieldUser }) {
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
        <div className="flex items-center gap-1.5 flex-shrink-0">
          {user.isOnline ? <Wifi size={14} className="text-emerald-500" /> : <WifiOff size={14} className="text-gray-300" />}
          <span className={clsx('text-xs font-medium', user.isOnline ? 'text-emerald-600' : 'text-gray-400')}>
            {user.isOnline ? 'Online' : 'Offline'}
          </span>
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

      {user.phone && (
        <p className="text-xs text-gray-400 mt-3">{user.phone}</p>
      )}
    </div>
  )
}
