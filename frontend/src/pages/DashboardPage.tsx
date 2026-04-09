import { useQuery } from '@tanstack/react-query'
import { getDashboard } from '../lib/api'
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer } from 'recharts'
import { MapPin, Users, Store, CheckCircle, Clock, AlertCircle, TrendingUp, Wifi, WifiOff } from 'lucide-react'
import { clsx } from 'clsx'

export default function DashboardPage() {
  const { data, isLoading } = useQuery({ queryKey: ['dashboard'], queryFn: () => getDashboard().then(r => r.data), refetchInterval: 30000 })

  if (isLoading) return <DashboardSkeleton />

  const d = data!
  const visitRate = d.visitCompletionRate

  const kpis = [
    { label: 'Visitas hoy', value: d.visitsToday, icon: MapPin, color: 'indigo', sub: `${d.visitsCompleted} completadas` },
    { label: 'PDVs activos', value: d.totalPdvs, icon: Store, color: 'violet', sub: 'puntos de venta' },
    { label: 'Equipo en campo', value: d.fieldTeamTotal, icon: Users, color: 'sky', sub: `${d.fieldTeamOnline} en línea` },
    { label: 'Score Tienda Perfecta', value: `${d.avgPerfectStoreScore}%`, icon: TrendingUp, color: 'emerald', sub: 'promedio del día' },
  ]

  return (
    <div className="p-6 space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Dashboard</h1>
          <p className="text-gray-500 text-sm">Resumen operacional en tiempo real</p>
        </div>
        <div className="flex items-center gap-2 text-sm text-emerald-600 bg-emerald-50 px-3 py-1.5 rounded-full">
          <div className="w-2 h-2 bg-emerald-500 rounded-full animate-pulse" />
          Actualizado hace unos segundos
        </div>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        {kpis.map(({ label, value, icon: Icon, color, sub }) => (
          <div key={label} className="bg-white rounded-2xl p-5 border border-gray-100 shadow-sm hover:shadow-md transition">
            <div className="flex items-start justify-between mb-3">
              <div className={clsx('w-10 h-10 rounded-xl flex items-center justify-center',
                `bg-${color}-100`)}>
                <Icon className={`w-5 h-5 text-${color}-600`} size={20} />
              </div>
            </div>
            <p className="text-3xl font-bold text-gray-900">{value}</p>
            <p className="font-medium text-gray-700 mt-0.5">{label}</p>
            <p className="text-sm text-gray-400 mt-0.5">{sub}</p>
          </div>
        ))}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        {/* Visit status breakdown */}
        <div className="bg-white rounded-2xl border border-gray-100 p-5 shadow-sm">
          <h3 className="font-semibold text-gray-900 mb-4">Estado de visitas hoy</h3>
          <div className="space-y-3">
            {[
              { label: 'Completadas', value: d.visitsCompleted, total: d.visitsToday, color: 'emerald', icon: CheckCircle },
              { label: 'En progreso', value: d.visitsInProgress, total: d.visitsToday, color: 'sky', icon: Clock },
              { label: 'Pendientes', value: d.visitsPending, total: d.visitsToday, color: 'amber', icon: Clock },
              { label: 'Sin completar', value: d.visitsMissed, total: d.visitsToday, color: 'red', icon: AlertCircle },
            ].map(({ label, value, total, color, icon: Icon }) => (
              <div key={label}>
                <div className="flex items-center justify-between mb-1">
                  <div className="flex items-center gap-2">
                    <Icon className={`w-4 h-4 text-${color}-500`} size={16} />
                    <span className="text-sm text-gray-600">{label}</span>
                  </div>
                  <span className="text-sm font-semibold text-gray-900">{value}</span>
                </div>
                <div className="h-2 bg-gray-100 rounded-full overflow-hidden">
                  <div
                    className={`h-full bg-${color}-500 rounded-full transition-all duration-500`}
                    style={{ width: `${total > 0 ? (value / total) * 100 : 0}%` }}
                  />
                </div>
              </div>
            ))}
          </div>
          <div className="mt-4 pt-4 border-t border-gray-100 flex items-center justify-between">
            <span className="text-sm text-gray-500">Tasa de cumplimiento</span>
            <span className={clsx('text-sm font-bold', visitRate >= 70 ? 'text-emerald-600' : visitRate >= 40 ? 'text-amber-600' : 'text-red-600')}>
              {visitRate.toFixed(0)}%
            </span>
          </div>
        </div>

        {/* Weekly trend */}
        <div className="lg:col-span-2 bg-white rounded-2xl border border-gray-100 p-5 shadow-sm">
          <h3 className="font-semibold text-gray-900 mb-4">Tendencia semanal de visitas</h3>
          <ResponsiveContainer width="100%" height={180}>
            <BarChart data={d.weeklyTrend} barSize={18} barGap={4}>
              <XAxis dataKey="day" tick={{ fontSize: 12, fill: '#9ca3af' }} axisLine={false} tickLine={false} />
              <YAxis hide />
              <Tooltip
                contentStyle={{ borderRadius: 12, border: 'none', boxShadow: '0 4px 20px rgba(0,0,0,0.1)', fontSize: 12 }}
                cursor={{ fill: 'rgba(99,102,241,0.05)', radius: 8 }}
              />
              <Bar dataKey="completed" name="Completadas" fill="#4f46e5" radius={[4, 4, 0, 0]} />
              <Bar dataKey="missed" name="Sin completar" fill="#f87171" radius={[4, 4, 0, 0]} />
              <Bar dataKey="pending" name="Pendientes" fill="#fbbf24" radius={[4, 4, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
          <div className="flex items-center gap-6 mt-3 justify-center">
            {[{ color: 'bg-indigo-500', label: 'Completadas' }, { color: 'bg-red-400', label: 'Sin completar' }, { color: 'bg-amber-400', label: 'Pendientes' }].map(i => (
              <div key={i.label} className="flex items-center gap-1.5">
                <div className={`w-2.5 h-2.5 rounded-sm ${i.color}`} />
                <span className="text-xs text-gray-500">{i.label}</span>
              </div>
            ))}
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {/* Goals */}
        <div className="bg-white rounded-2xl border border-gray-100 p-5 shadow-sm">
          <h3 className="font-semibold text-gray-900 mb-4">Metas del mes</h3>
          <div className="space-y-4">
            {d.goals.map(goal => (
              <div key={goal.name}>
                <div className="flex justify-between items-center mb-1.5">
                  <span className="text-sm font-medium text-gray-700">{goal.name}</span>
                  <span className={clsx('text-sm font-bold', goal.progress >= 80 ? 'text-emerald-600' : goal.progress >= 60 ? 'text-amber-600' : 'text-red-600')}>
                    {goal.progress.toFixed(0)}%
                  </span>
                </div>
                <div className="h-2.5 bg-gray-100 rounded-full overflow-hidden">
                  <div
                    className={clsx('h-full rounded-full transition-all duration-700',
                      goal.progress >= 80 ? 'bg-emerald-500' : goal.progress >= 60 ? 'bg-amber-500' : 'bg-red-500')}
                    style={{ width: `${goal.progress}%` }}
                  />
                </div>
                <p className="text-xs text-gray-400 mt-1">{goal.current.toFixed(0)} / {goal.target.toFixed(0)}</p>
              </div>
            ))}
          </div>
        </div>

        {/* Field team status */}
        <div className="bg-white rounded-2xl border border-gray-100 p-5 shadow-sm">
          <h3 className="font-semibold text-gray-900 mb-4">Estado del equipo</h3>
          <div className="grid grid-cols-2 gap-4">
            <div className="flex flex-col items-center justify-center p-4 bg-emerald-50 rounded-xl">
              <div className="flex items-center gap-2 mb-2">
                <Wifi className="w-5 h-5 text-emerald-500" />
                <span className="text-3xl font-bold text-emerald-700">{d.fieldTeamOnline}</span>
              </div>
              <span className="text-sm font-medium text-emerald-600">En línea</span>
              <div className="w-2 h-2 bg-emerald-500 rounded-full animate-pulse mt-1" />
            </div>
            <div className="flex flex-col items-center justify-center p-4 bg-gray-50 rounded-xl">
              <div className="flex items-center gap-2 mb-2">
                <WifiOff className="w-5 h-5 text-gray-400" />
                <span className="text-3xl font-bold text-gray-600">{d.fieldTeamOffline}</span>
              </div>
              <span className="text-sm font-medium text-gray-500">Sin conexión</span>
              <div className="w-2 h-2 bg-gray-300 rounded-full mt-1" />
            </div>
          </div>
          <div className="mt-4 pt-4 border-t border-gray-100">
            <div className="flex justify-between text-sm mb-1.5">
              <span className="text-gray-500">Conectividad</span>
              <span className="font-semibold text-gray-900">
                {d.fieldTeamTotal > 0 ? ((d.fieldTeamOnline / d.fieldTeamTotal) * 100).toFixed(0) : 0}%
              </span>
            </div>
            <div className="h-2 bg-gray-100 rounded-full overflow-hidden">
              <div className="h-full bg-emerald-500 rounded-full"
                style={{ width: `${d.fieldTeamTotal > 0 ? (d.fieldTeamOnline / d.fieldTeamTotal) * 100 : 0}%` }} />
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}

function DashboardSkeleton() {
  return (
    <div className="p-6 space-y-6">
      <div className="h-8 w-48 bg-gray-200 rounded-lg animate-pulse" />
      <div className="grid grid-cols-4 gap-4">
        {[...Array(4)].map((_, i) => <div key={i} className="h-32 bg-gray-200 rounded-2xl animate-pulse" />)}
      </div>
      <div className="grid grid-cols-3 gap-4">
        <div className="h-64 bg-gray-200 rounded-2xl animate-pulse" />
        <div className="col-span-2 h-64 bg-gray-200 rounded-2xl animate-pulse" />
      </div>
    </div>
  )
}
