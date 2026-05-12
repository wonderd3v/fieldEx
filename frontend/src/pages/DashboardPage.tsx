import { useQuery } from '@tanstack/react-query'
import { getDashboard } from '../lib/api'
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer } from 'recharts'
import type { TooltipProps } from 'recharts'
import { MapPin, Users, Store, CheckCircle, Clock, AlertCircle, TrendingUp, Wifi, WifiOff, ArrowUpRight } from 'lucide-react'
import { clsx } from 'clsx'

const KPI_COLORS = {
  indigo:  { bubble: 'bg-indigo-100',  icon: 'text-indigo-600',  badge: 'bg-indigo-50 text-indigo-600' },
  violet:  { bubble: 'bg-violet-100',  icon: 'text-violet-600',  badge: 'bg-violet-50 text-violet-600' },
  sky:     { bubble: 'bg-sky-100',     icon: 'text-sky-600',     badge: 'bg-sky-50 text-sky-600' },
  emerald: { bubble: 'bg-emerald-100', icon: 'text-emerald-600', badge: 'bg-emerald-50 text-emerald-600' },
} as const

type KpiColor = keyof typeof KPI_COLORS

interface BarPayload { name?: string; fill?: string; value?: number | string }
interface ChartTooltipProps extends TooltipProps<number, string> {
  payload?: BarPayload[]
  label?: string
}

function CustomTooltip({ active, payload, label }: ChartTooltipProps) {
  if (!active || !payload?.length) return null
  return (
    <div className="bg-white rounded-2xl border border-gray-100 shadow-xl p-3 text-xs">
      <p className="font-semibold text-gray-700 mb-2">{label}</p>
      {payload.map(p => (
        <div key={p.name} className="flex items-center gap-2 mb-1">
          <div className="w-2 h-2 rounded-sm" style={{ background: p.fill }} />
          <span className="text-gray-500">{p.name}:</span>
          <span className="font-semibold text-gray-900 tabular-nums">{p.value}</span>
        </div>
      ))}
    </div>
  )
}

export default function DashboardPage() {
  const { data, isLoading } = useQuery({
    queryKey: ['dashboard'],
    queryFn: () => getDashboard().then(r => r.data),
    refetchInterval: 30000,
  })

  if (isLoading) return <DashboardSkeleton />

  const d = data!
  const visitRate = d.visitCompletionRate
  const connectivityRate = d.fieldTeamTotal > 0
    ? Math.round((d.fieldTeamOnline / d.fieldTeamTotal) * 100)
    : 0

  const kpis: Array<{ label: string; value: number | string; icon: React.ElementType; color: KpiColor; badge: string }> = [
    { label: 'Visitas hoy',           value: d.visitsToday,            icon: MapPin,    color: 'indigo',  badge: `${d.visitsCompleted} completadas` },
    { label: 'PDVs activos',          value: d.totalPdvs,              icon: Store,     color: 'violet',  badge: 'puntos de venta' },
    { label: 'Equipo en campo',       value: d.fieldTeamTotal,         icon: Users,     color: 'sky',     badge: `${d.fieldTeamOnline} en línea` },
    { label: 'Score Tienda Perfecta', value: `${d.avgPerfectStoreScore}%`, icon: TrendingUp, color: 'emerald', badge: 'promedio del día' },
  ]

  return (
    <div className="p-6 space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Dashboard</h1>
          <p className="text-gray-500 text-sm">Resumen operacional en tiempo real</p>
        </div>
        <div className="flex items-center gap-2 text-sm text-emerald-600 bg-emerald-50 px-3 py-1.5 rounded-full border border-emerald-100">
          <div className="w-2 h-2 bg-emerald-500 rounded-full animate-pulse" />
          Actualizado hace unos segundos
        </div>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        {kpis.map(({ label, value, icon: Icon, color, badge }) => {
          const c = KPI_COLORS[color]
          return (
            <div key={label} className="bg-white rounded-2xl p-5 border border-gray-100 shadow-sm hover:shadow-md transition group">
              <div className="flex items-start justify-between mb-4">
                <div className={clsx('w-11 h-11 rounded-xl flex items-center justify-center', c.bubble)}>
                  <Icon className={clsx('w-5 h-5', c.icon)} size={20} />
                </div>
                <span className={clsx('flex items-center gap-1 text-xs font-medium px-2 py-1 rounded-full', c.badge)}>
                  <ArrowUpRight size={11} />
                  {badge}
                </span>
              </div>
              <p className="text-4xl font-bold text-gray-900 tabular-nums tracking-tight">{value}</p>
              <p className="text-sm font-medium text-gray-500 mt-1">{label}</p>
            </div>
          )
        })}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        {/* Visit status breakdown */}
        <div className="bg-white rounded-2xl border border-gray-100 p-5 shadow-sm">
          <h3 className="font-semibold text-gray-900 mb-4">Estado de visitas hoy</h3>
          <div className="space-y-3.5">
            {[
              { label: 'Completadas',  value: d.visitsCompleted, total: d.visitsToday, color: 'bg-emerald-500', textColor: 'text-emerald-600', icon: CheckCircle },
              { label: 'En progreso',  value: d.visitsInProgress, total: d.visitsToday, color: 'bg-sky-400',    textColor: 'text-sky-600',     icon: Clock },
              { label: 'Pendientes',   value: d.visitsPending,   total: d.visitsToday, color: 'bg-amber-400',  textColor: 'text-amber-600',   icon: Clock },
              { label: 'Sin completar',value: d.visitsMissed,    total: d.visitsToday, color: 'bg-rose-400',   textColor: 'text-rose-600',    icon: AlertCircle },
            ].map(({ label, value, total, color, textColor, icon: Icon }) => (
              <div key={label}>
                <div className="flex items-center justify-between mb-1.5">
                  <div className="flex items-center gap-2">
                    <Icon className={clsx('w-3.5 h-3.5', textColor)} size={14} />
                    <span className="text-sm text-gray-600">{label}</span>
                  </div>
                  <span className="text-sm font-semibold text-gray-900 tabular-nums">{value}</span>
                </div>
                <div className="h-1.5 bg-gray-100 rounded-full overflow-hidden">
                  <div
                    className={clsx('h-full rounded-full transition-all duration-700', color)}
                    style={{ width: `${total > 0 ? (value / total) * 100 : 0}%` }}
                  />
                </div>
              </div>
            ))}
          </div>
          <div className="mt-5 pt-4 border-t border-gray-100 flex items-center justify-between">
            <span className="text-sm text-gray-500">Tasa de cumplimiento</span>
            <span className={clsx(
              'text-sm font-bold tabular-nums',
              visitRate >= 70 ? 'text-emerald-600' : visitRate >= 40 ? 'text-amber-600' : 'text-rose-600'
            )}>
              {visitRate.toFixed(0)}%
            </span>
          </div>
        </div>

        {/* Weekly trend */}
        <div className="lg:col-span-2 bg-white rounded-2xl border border-gray-100 p-5 shadow-sm">
          <div className="flex items-center justify-between mb-5">
            <h3 className="font-semibold text-gray-900">Tendencia semanal de visitas</h3>
          </div>
          <ResponsiveContainer width="100%" height={180}>
            <BarChart data={d.weeklyTrend} barSize={16} barGap={3} barCategoryGap="30%">
              <XAxis
                dataKey="day"
                tick={{ fontSize: 11, fill: '#9ca3af', fontWeight: 500 }}
                axisLine={false}
                tickLine={false}
              />
              <YAxis hide />
              <Tooltip content={<CustomTooltip />} cursor={{ fill: 'rgba(99,102,241,0.04)', radius: 8 }} />
              <Bar dataKey="completed" name="Completadas"   fill="#6366f1" radius={[5, 5, 2, 2]} />
              <Bar dataKey="missed"    name="Sin completar" fill="#fb7185" radius={[5, 5, 2, 2]} />
              <Bar dataKey="pending"   name="Pendientes"    fill="#fbbf24" radius={[5, 5, 2, 2]} />
            </BarChart>
          </ResponsiveContainer>
          <div className="flex items-center gap-6 mt-2 justify-center">
            {[
              { color: 'bg-indigo-500', label: 'Completadas' },
              { color: 'bg-rose-400',   label: 'Sin completar' },
              { color: 'bg-amber-400',  label: 'Pendientes' },
            ].map(i => (
              <div key={i.label} className="flex items-center gap-1.5">
                <div className={clsx('w-2.5 h-2.5 rounded-sm', i.color)} />
                <span className="text-xs text-gray-400 font-medium">{i.label}</span>
              </div>
            ))}
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {/* Field team status */}
        <div className="bg-white rounded-2xl border border-gray-100 p-5 shadow-sm">
          <h3 className="font-semibold text-gray-900 mb-4">Estado del equipo</h3>
          <div className="grid grid-cols-2 gap-4">
            <div className="flex flex-col items-center justify-center p-5 bg-emerald-50 rounded-2xl border border-emerald-100">
              <div className="relative mb-1">
                <div className="absolute inset-0 bg-emerald-400 rounded-full opacity-20 animate-ping" />
                <Wifi className="w-6 h-6 text-emerald-500 relative" />
              </div>
              <span className="text-4xl font-bold text-emerald-700 tabular-nums mt-2">{d.fieldTeamOnline}</span>
              <span className="text-sm font-medium text-emerald-600 mt-0.5">En línea</span>
            </div>
            <div className="flex flex-col items-center justify-center p-5 bg-gray-50 rounded-2xl border border-gray-100">
              <WifiOff className="w-6 h-6 text-gray-400 mb-1" />
              <span className="text-4xl font-bold text-gray-500 tabular-nums mt-2">{d.fieldTeamOffline}</span>
              <span className="text-sm font-medium text-gray-400 mt-0.5">Sin conexión</span>
            </div>
          </div>
          <div className="mt-4 pt-4 border-t border-gray-100">
            <div className="flex justify-between text-sm mb-2">
              <span className="text-gray-500">Conectividad del equipo</span>
              <span className="font-bold text-gray-900 tabular-nums">{connectivityRate}%</span>
            </div>
            <div className="h-2 bg-gray-100 rounded-full overflow-hidden">
              <div
                className="h-full bg-emerald-500 rounded-full transition-all duration-700"
                style={{ width: `${connectivityRate}%` }}
              />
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
        {[...Array(4)].map((_, i) => <div key={i} className="h-36 bg-gray-200 rounded-2xl animate-pulse" />)}
      </div>
      <div className="grid grid-cols-3 gap-4">
        <div className="h-64 bg-gray-200 rounded-2xl animate-pulse" />
        <div className="col-span-2 h-64 bg-gray-200 rounded-2xl animate-pulse" />
      </div>
      <div className="grid grid-cols-2 gap-4">
        <div className="h-48 bg-gray-200 rounded-2xl animate-pulse" />
      </div>
    </div>
  )
}
