import { useQuery } from '@tanstack/react-query'
import { getCoverage, getUsers, ROLE_LABELS } from '../lib/api'
import { useState, useMemo } from 'react'
import { AlertTriangle, CheckCircle, Clock } from 'lucide-react'
import { clsx } from 'clsx'

const THRESHOLDS = [
  { label: 'Últimos 7 días', value: 7 },
  { label: 'Últimos 14 días', value: 14 },
  { label: 'Últimos 30 días', value: 30 },
  { label: 'Sin visitar', value: -1 },
]

function statusBadge(days: number | null | undefined) {
  if (days == null) return { label: 'Sin visitar', cls: 'bg-red-100 text-red-700', icon: AlertTriangle }
  if (days <= 7) return { label: `${days}d`, cls: 'bg-emerald-100 text-emerald-700', icon: CheckCircle }
  if (days <= 14) return { label: `${days}d`, cls: 'bg-amber-100 text-amber-700', icon: Clock }
  return { label: `${days}d`, cls: 'bg-red-100 text-red-700', icon: AlertTriangle }
}

export default function CoveragePage() {
  const [threshold, setThreshold] = useState<number>(30)
  const [city, setCity] = useState('')
  const [userId, setUserId] = useState('')

  const { data: records = [], isLoading } = useQuery({
    queryKey: ['coverage'],
    queryFn: () => getCoverage().then(r => r.data),
  })

  const { data: users = [] } = useQuery({
    queryKey: ['users'],
    queryFn: () => getUsers().then(r => r.data),
  })

  const cities = useMemo(() => [...new Set(records.map(r => r.city).filter(Boolean))].sort(), [records])
  const mercaderistas = useMemo(
    () => users.filter(u => u.role === 'Promoter'),
    [users]
  )

  const filtered = useMemo(() => {
    const nameToFilter = userId ? users.find(u => u.id === Number(userId))?.name : undefined
    return records.filter(r => {
      if (threshold === -1) {
        if (r.lastVisitDate != null) return false  // keep only never-visited
      } else {
        if (r.daysSinceVisit == null) return false  // exclude never-visited from date-range filters
        if (r.daysSinceVisit > threshold) return false
      }
      if (city && r.city !== city) return false
      if (userId && nameToFilter && r.lastPromoterName !== nameToFilter) return false
      return true
    })
  }, [records, threshold, city, userId, users])

  if (isLoading) return <div className="p-6 text-gray-500">Cargando...</div>

  return (
    <div className="p-6 space-y-4">
      <div>
        <h1 className="text-2xl font-bold text-gray-900">Cobertura de PDVs</h1>
        <p className="text-sm text-gray-500 mt-1">PDVs ordenados por días sin visita — los más críticos primero.</p>
      </div>

      {/* Filters */}
      <div className="flex flex-wrap gap-3">
        <select
          value={threshold}
          onChange={e => setThreshold(Number(e.target.value))}
          className="px-3 py-2 border border-gray-200 rounded-lg text-sm bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
        >
          {THRESHOLDS.map(t => (
            <option key={t.value} value={t.value}>{t.label}</option>
          ))}
        </select>

        <select
          value={city}
          onChange={e => setCity(e.target.value)}
          className="px-3 py-2 border border-gray-200 rounded-lg text-sm bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
        >
          <option value="">Todas las ciudades</option>
          {cities.map(c => <option key={c} value={c}>{c}</option>)}
        </select>

        <select
          value={userId}
          onChange={e => setUserId(e.target.value)}
          className="px-3 py-2 border border-gray-200 rounded-lg text-sm bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
        >
          <option value="">Todos los {ROLE_LABELS['Promoter']}s</option>
          {mercaderistas.map(u => <option key={u.id} value={u.id}>{u.name}</option>)}
        </select>

        <span className="ml-auto text-sm text-gray-400 self-center">{filtered.length} PDVs</span>
      </div>

      {/* Table */}
      <div className="bg-white rounded-xl border border-gray-200 overflow-hidden">
        <table className="w-full text-sm">
          <thead className="bg-gray-50 border-b border-gray-200">
            <tr>
              <th className="text-left px-4 py-3 font-medium text-gray-600">PDV</th>
              <th className="text-left px-4 py-3 font-medium text-gray-600">Canal</th>
              <th className="text-left px-4 py-3 font-medium text-gray-600">Ciudad</th>
              <th className="text-left px-4 py-3 font-medium text-gray-600">{ROLE_LABELS['Promoter']}</th>
              <th className="text-left px-4 py-3 font-medium text-gray-600">Última visita</th>
              <th className="text-left px-4 py-3 font-medium text-gray-600">Días sin visita</th>
              <th className="text-left px-4 py-3 font-medium text-gray-600">Último score</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-100">
            {filtered.map(r => {
              const badge = statusBadge(r.daysSinceVisit)
              const BadgeIcon = badge.icon
              return (
                <tr key={r.pdvId} className="hover:bg-gray-50 transition">
                  <td className="px-4 py-3">
                    <p className="font-medium text-gray-900">{r.pdvName}</p>
                    <p className="text-xs text-gray-400">{r.pdvCode}</p>
                  </td>
                  <td className="px-4 py-3 text-gray-600">{r.channel || '—'}</td>
                  <td className="px-4 py-3 text-gray-600">{r.city || '—'}</td>
                  <td className="px-4 py-3 text-gray-600">{r.lastPromoterName || '—'}</td>
                  <td className="px-4 py-3 text-gray-600">{r.lastVisitDate ?? '—'}</td>
                  <td className="px-4 py-3">
                    <span className={clsx('inline-flex items-center gap-1 px-2 py-1 rounded-full text-xs font-medium', badge.cls)}>
                      <BadgeIcon size={12} />
                      {badge.label}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-gray-600">
                    {r.lastScore !== undefined && r.lastScore !== null ? `${r.lastScore}%` : '—'}
                  </td>
                </tr>
              )
            })}
            {filtered.length === 0 && (
              <tr>
                <td colSpan={7} className="px-4 py-8 text-center text-gray-400">No hay PDVs con estos filtros.</td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  )
}
