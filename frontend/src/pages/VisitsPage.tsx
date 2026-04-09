import { useQuery } from '@tanstack/react-query'
import { getVisits, type Visit } from '../lib/api'
import { useState } from 'react'
import { MapPin, Clock, CheckCircle, AlertCircle, PlayCircle, Calendar, Search, Star } from 'lucide-react'
import { clsx } from 'clsx'

const STATUS_CONFIG = {
  Scheduled: { label: 'Programada', color: 'bg-gray-100 text-gray-600', icon: Calendar },
  InProgress: { label: 'En progreso', color: 'bg-sky-100 text-sky-700', icon: PlayCircle },
  Completed: { label: 'Completada', color: 'bg-emerald-100 text-emerald-700', icon: CheckCircle },
  Justified: { label: 'Justificada', color: 'bg-amber-100 text-amber-700', icon: AlertCircle },
  Missed: { label: 'No realizada', color: 'bg-red-100 text-red-600', icon: AlertCircle },
}

export default function VisitsPage() {
  const today = new Date().toISOString().split('T')[0]
  const [date, setDate] = useState(today)
  const [search, setSearch] = useState('')
  const [statusFilter, setStatusFilter] = useState('')

  const { data = [], isLoading } = useQuery({
    queryKey: ['visits', date],
    queryFn: () => getVisits(date).then(r => r.data)
  })

  const filtered = data.filter(v => {
    const q = search.toLowerCase()
    return (!q || v.pdvName.toLowerCase().includes(q) || v.userName.toLowerCase().includes(q)) &&
      (!statusFilter || v.status === statusFilter)
  })

  const counts = {
    total: data.length,
    completed: data.filter(v => v.status === 'Completed').length,
    inProgress: data.filter(v => v.status === 'InProgress').length,
    pending: data.filter(v => v.status === 'Scheduled').length,
    missed: data.filter(v => v.status === 'Missed' || v.status === 'Justified').length,
  }

  return (
    <div className="p-6 space-y-5">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Visitas</h1>
          <p className="text-gray-500 text-sm">{counts.total} visitas programadas · {counts.completed} completadas</p>
        </div>
        <input type="date" value={date} onChange={e => setDate(e.target.value)}
          className="px-3 py-2 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500 bg-white" />
      </div>

      {/* Status pills */}
      <div className="flex gap-3 flex-wrap">
        {[
          { key: '', label: `Todas (${counts.total})` },
          { key: 'Completed', label: `Completadas (${counts.completed})` },
          { key: 'InProgress', label: `En progreso (${counts.inProgress})` },
          { key: 'Scheduled', label: `Pendientes (${counts.pending})` },
          { key: 'Missed', label: `No realizadas (${counts.missed})` },
        ].map(({ key, label }) => (
          <button key={key} onClick={() => setStatusFilter(key)}
            className={clsx('px-3 py-1.5 rounded-full text-xs font-medium transition',
              statusFilter === key ? 'bg-indigo-600 text-white' : 'bg-white border border-gray-200 text-gray-600 hover:bg-gray-50')}>
            {label}
          </button>
        ))}
      </div>

      <div className="relative">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" size={16} />
        <input type="text" placeholder="Buscar por PDV o promotor..."
          value={search} onChange={e => setSearch(e.target.value)}
          className="w-full pl-9 pr-4 py-2.5 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500 bg-white max-w-md" />
      </div>

      {isLoading ? (
        <div className="space-y-3">
          {[...Array(5)].map((_, i) => <div key={i} className="h-20 bg-gray-100 rounded-xl animate-pulse" />)}
        </div>
      ) : (
        <div className="space-y-2">
          {filtered.map(visit => <VisitRow key={visit.id} visit={visit} />)}
          {filtered.length === 0 && (
            <div className="text-center py-16 text-gray-400">
              <MapPin size={40} className="mx-auto mb-3 opacity-30" />
              <p>No hay visitas para esta fecha</p>
            </div>
          )}
        </div>
      )}
    </div>
  )
}

function VisitRow({ visit }: { visit: Visit }) {
  const sc = STATUS_CONFIG[visit.status as keyof typeof STATUS_CONFIG] ?? STATUS_CONFIG.Scheduled
  const Icon = sc.icon

  const duration = visit.checkInAt && visit.checkOutAt
    ? Math.round((new Date(visit.checkOutAt).getTime() - new Date(visit.checkInAt).getTime()) / 60000)
    : null

  return (
    <div className="bg-white rounded-xl border border-gray-100 p-4 hover:shadow-sm transition">
      <div className="flex items-start gap-4">
        <div className={clsx('w-9 h-9 rounded-xl flex items-center justify-center flex-shrink-0 mt-0.5', sc.color)}>
          <Icon size={18} />
        </div>
        <div className="flex-1 min-w-0">
          <div className="flex items-start justify-between gap-2">
            <div>
              <p className="font-semibold text-gray-900">{visit.pdvName}</p>
              <p className="text-sm text-gray-500 mt-0.5">{visit.pdvAddress}</p>
            </div>
            <span className={clsx('text-xs px-2.5 py-1 rounded-full font-medium flex-shrink-0', sc.color)}>{sc.label}</span>
          </div>
          <div className="flex items-center gap-4 mt-2 flex-wrap">
            <div className="flex items-center gap-1 text-xs text-gray-400">
              <span className="font-medium text-gray-600">{visit.userName}</span>
            </div>
            {visit.checkInAt && (
              <div className="flex items-center gap-1 text-xs text-gray-400">
                <Clock size={12} />
                <span>Entrada: {new Date(visit.checkInAt).toLocaleTimeString('es-DO', { hour: '2-digit', minute: '2-digit' })}</span>
              </div>
            )}
            {duration != null && (
              <div className="flex items-center gap-1 text-xs text-gray-400">
                <span>{duration} min</span>
              </div>
            )}
            {visit.score != null && (
              <div className="flex items-center gap-1 text-xs">
                <Star size={12} className="text-amber-400 fill-amber-400" />
                <span className="font-semibold text-gray-700">{visit.score}%</span>
              </div>
            )}
          </div>
          {visit.notes && <p className="text-xs text-gray-400 mt-1.5 italic">"{visit.notes}"</p>}
        </div>
      </div>
    </div>
  )
}
