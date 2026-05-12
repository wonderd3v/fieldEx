import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { getVisits, getPdvs, getUsers, createVisit, updateVisit, cancelVisit, getTaskTemplates, type Visit, type Pdv, type FieldUser, type CreateVisitRequest, type TaskTemplate } from '../lib/api'
import { getUser } from '../lib/auth'
import { useState, useEffect } from 'react'
import { MapPin, Clock, CheckCircle, AlertCircle, PlayCircle, Calendar, Search, Star, Plus, Pencil, Trash2, X, ChevronDown, XCircle } from 'lucide-react'
import { clsx } from 'clsx'
import TaskList from '../components/TaskList'
import StatusPill from '../components/StatusPill'
import GeoWarningBadge from '../components/GeoWarningBadge'

const STATUS_ICONS: Record<string, { icon: React.ElementType; iconBg: string; iconColor: string }> = {
  Scheduled:  { icon: Calendar,    iconBg: 'bg-gray-100',    iconColor: 'text-gray-500' },
  InProgress: { icon: PlayCircle,  iconBg: 'bg-sky-100',     iconColor: 'text-sky-600' },
  Completed:  { icon: CheckCircle, iconBg: 'bg-emerald-100', iconColor: 'text-emerald-600' },
  Justified:  { icon: AlertCircle, iconBg: 'bg-amber-100',   iconColor: 'text-amber-600' },
  Missed:     { icon: AlertCircle, iconBg: 'bg-rose-100',    iconColor: 'text-rose-600' },
  Cancelled:  { icon: XCircle,     iconBg: 'bg-gray-100',    iconColor: 'text-gray-400' },
}

export default function VisitsPage() {
  const today = new Date().toISOString().split('T')[0]
  const [date, setDate] = useState(today)
  const [search, setSearch] = useState('')
  const [statusFilter, setStatusFilter] = useState('')
  const [selectedId, setSelectedId] = useState<number | null>(null)
  const [showForm, setShowForm] = useState(false)
  const [editing, setEditing] = useState<Visit | null>(null)
  const [activeTab, setActiveTab] = useState<'info' | 'tareas'>('info')

  const currentUser = getUser()
  const userRole = currentUser?.role ?? ''
  const canManage = userRole === 'Director' || userRole === 'Supervisor'

  useEffect(() => {
    const t = setTimeout(() => setActiveTab('info'), 0)
    return () => clearTimeout(t)
  }, [selectedId])

  const qc = useQueryClient()
  const { data = [], isLoading } = useQuery({
    queryKey: ['visits', date],
    queryFn: () => getVisits(date).then(r => r.data),
  })
  const selected = data.find(v => v.id === selectedId) ?? null
  const canCompleteTask = canManage || currentUser?.id === selected?.userId
  const { data: pdvs = [] } = useQuery({ queryKey: ['pdvs'], queryFn: () => getPdvs().then(r => r.data) })
  const { data: users = [] } = useQuery({ queryKey: ['users'], queryFn: () => getUsers().then(r => r.data) })
  const { data: taskTemplates = [] } = useQuery({
    queryKey: ['task-templates'],
    queryFn: () => getTaskTemplates().then(r => r.data),
    enabled: canManage,
  })

  const createMut = useMutation({
    mutationFn: createVisit,
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['visits'] }); setShowForm(false) },
  })
  const updateMut = useMutation({
    mutationFn: ({ id, data }: { id: number; data: CreateVisitRequest }) => updateVisit(id, data),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['visits'] }); setEditing(null); setSelectedId(null) },
  })
  const cancelMut = useMutation({
    mutationFn: cancelVisit,
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['visits'] }); setSelectedId(null) },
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
    <div className="relative h-full">
      {/* Main scrollable content */}
      <div className="h-full overflow-y-auto p-6 space-y-5">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-2xl font-bold text-gray-900">Visitas</h1>
            <p className="text-gray-500 text-sm">{counts.total} visitas programadas · {counts.completed} completadas</p>
          </div>
          <div className="flex items-center gap-3">
            {/* Date quick pill + custom */}
            <div className="flex items-center gap-1.5 bg-white border border-gray-200 rounded-xl p-1">
              <button
                onClick={() => setDate(today)}
                className={clsx(
                  'px-3 py-1.5 rounded-lg text-xs font-semibold transition',
                  date === today ? 'bg-indigo-600 text-white shadow-sm' : 'text-gray-500 hover:bg-gray-100'
                )}
              >
                Hoy
              </button>
              <input
                type="date"
                value={date}
                onChange={e => setDate(e.target.value)}
                className="px-2 py-1.5 text-xs text-gray-600 focus:outline-none bg-transparent cursor-pointer"
              />
            </div>
            {canManage && (
              <button
                onClick={() => { setShowForm(true); setEditing(null) }}
                className="flex items-center gap-2 px-4 py-2.5 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl text-sm font-semibold transition shadow-lg shadow-indigo-200"
              >
                <Plus size={16} /> Nueva visita
              </button>
            )}
          </div>
        </div>

        {/* Inline Create/Edit form */}
        {(showForm || editing) && (
          <VisitForm
            key={editing ? `edit-${editing.id}` : 'create'}
            visit={editing}
            users={users}
            pdvs={pdvs}
            taskTemplates={taskTemplates}
            onSubmit={(data) => {
              if (editing) updateMut.mutate({ id: editing.id, data })
              else createMut.mutate(data)
            }}
            onCancel={() => { setShowForm(false); setEditing(null) }}
            loading={createMut.isPending || updateMut.isPending}
          />
        )}

        {/* Status filter pills */}
        <div className="flex gap-2 flex-wrap">
          {[
            { key: '',           label: `Todas (${counts.total})` },
            { key: 'Completed',  label: `Completadas (${counts.completed})` },
            { key: 'InProgress', label: `En progreso (${counts.inProgress})` },
            { key: 'Scheduled',  label: `Pendientes (${counts.pending})` },
            { key: 'Missed',     label: `No realizadas (${counts.missed})` },
          ].map(({ key, label }) => (
            <button
              key={key}
              onClick={() => setStatusFilter(key)}
              className={clsx(
                'px-3 py-1.5 rounded-full text-xs font-medium transition',
                statusFilter === key
                  ? 'bg-indigo-600 text-white shadow-sm shadow-indigo-200'
                  : 'bg-white border border-gray-200 text-gray-600 hover:bg-gray-50'
              )}
            >
              {label}
            </button>
          ))}
        </div>

        {/* Search */}
        <div className="relative max-w-md">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" size={16} />
          <input
            type="text"
            placeholder="Buscar por PDV o promotor..."
            value={search}
            onChange={e => setSearch(e.target.value)}
            className="w-full pl-9 pr-4 py-2.5 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500 bg-white"
          />
        </div>

        {/* Visit list */}
        {isLoading ? (
          <div className="space-y-3">
            {[...Array(5)].map((_, i) => <div key={i} className="h-20 bg-gray-100 rounded-xl animate-pulse" />)}
          </div>
        ) : (
          <div className="space-y-2">
            {filtered.map(visit => (
              <VisitRow
                key={visit.id}
                visit={visit}
                isSelected={selected?.id === visit.id}
                onClick={() => setSelectedId(selectedId === visit.id ? null : visit.id)}
              />
            ))}
            {filtered.length === 0 && (
              <div className="text-center py-16 text-gray-400">
                <MapPin size={40} className="mx-auto mb-3 opacity-30" />
                <p>No hay visitas para esta fecha</p>
              </div>
            )}
          </div>
        )}
      </div>

      {/* Backdrop */}
      <div
        onClick={() => setSelectedId(null)}
        className={clsx(
          'fixed inset-0 bg-black/20 backdrop-blur-[2px] z-30 transition-opacity duration-300',
          selected ? 'opacity-100' : 'opacity-0 pointer-events-none'
        )}
      />

      {/* Sliding detail panel */}
      <div className={clsx(
        'fixed inset-y-0 right-0 w-[420px] bg-white shadow-2xl z-40 flex flex-col',
        'transition-transform duration-300 ease-in-out',
        selected ? 'translate-x-0' : 'translate-x-full'
      )}>
        {selected && (
          <>
            {/* Panel header */}
            <div className="p-6 border-b border-gray-100 flex-shrink-0">
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <h2 className="font-bold text-gray-900 text-lg leading-tight truncate">{selected.pdvName}</h2>
                  <p className="text-sm text-gray-400 mt-0.5 truncate">{selected.pdvAddress}</p>
                </div>
                <button
                  onClick={() => setSelectedId(null)}
                  className="p-1.5 text-gray-400 hover:text-gray-600 hover:bg-gray-100 rounded-lg transition flex-shrink-0"
                >
                  <X size={18} />
                </button>
              </div>

              {/* Tab bar */}
              <div className="flex gap-1 mt-4 bg-gray-100 rounded-xl p-1">
                {(['info', 'tareas'] as const).map(tab => (
                  <button
                    key={tab}
                    onClick={() => setActiveTab(tab)}
                    className={clsx(
                      'flex-1 px-3 py-1.5 text-sm font-semibold rounded-lg transition',
                      activeTab === tab
                        ? 'bg-white text-gray-900 shadow-sm'
                        : 'text-gray-500 hover:text-gray-700'
                    )}
                  >
                    {tab === 'info' ? 'Info' : 'Tareas'}
                  </button>
                ))}
              </div>
            </div>

            {/* Panel body */}
            <div className="flex-1 overflow-y-auto p-6">
              {activeTab === 'info' && (
                <div className="space-y-5">
                  <div className="grid grid-cols-2 gap-4">
                    <DetailRow label="Promotor"        value={selected.userName} />
                    <DetailRow label="Fecha planificada" value={selected.plannedDate} />
                  </div>
                  <div>
                    <p className="text-xs font-medium text-gray-400 uppercase tracking-wide mb-1.5">Estado</p>
                    <StatusPill status={selected.status} />
                  </div>
                  {(selected.checkInAt || selected.checkOutAt) && (
                    <div className="grid grid-cols-2 gap-4">
                      {selected.checkInAt && (
                        <DetailRow
                          label="Check-in"
                          value={new Date(selected.checkInAt).toLocaleTimeString('es-DO', { hour: '2-digit', minute: '2-digit' })}
                        />
                      )}
                      {selected.checkOutAt && (
                        <DetailRow
                          label="Check-out"
                          value={new Date(selected.checkOutAt).toLocaleTimeString('es-DO', { hour: '2-digit', minute: '2-digit' })}
                        />
                      )}
                    </div>
                  )}
                  {selected.checkInAt && selected.checkOutAt && (
                    <DetailRow
                      label="Duración"
                      value={`${Math.round((new Date(selected.checkOutAt).getTime() - new Date(selected.checkInAt).getTime()) / 60000)} min`}
                    />
                  )}
                  {selected.score != null && (
                    <div>
                      <p className="text-xs font-medium text-gray-400 uppercase tracking-wide mb-1.5">Tienda Perfecta</p>
                      <div className="flex items-center gap-2">
                        <Star size={16} className="text-amber-400 fill-amber-400" />
                        <span className="text-xl font-bold text-gray-900 tabular-nums">{selected.score}%</span>
                      </div>
                    </div>
                  )}
                  {selected.checkInGeoWarning && (
                    <div>
                      <p className="text-xs font-medium text-gray-400 uppercase tracking-wide mb-1.5">Alerta de ubicación</p>
                      <div className="flex items-center gap-2">
                        <GeoWarningBadge distanceMeters={selected.checkInDistanceMeters} size="md" />
                        <span className="text-sm text-gray-500">Check-in fuera de zona permitida</span>
                      </div>
                    </div>
                  )}
                  {selected.notes && (
                    <div>
                      <p className="text-xs font-medium text-gray-400 uppercase tracking-wide mb-1.5">Notas</p>
                      <p className="text-sm text-gray-700 italic bg-gray-50 rounded-xl px-3 py-2.5">"{selected.notes}"</p>
                    </div>
                  )}
                </div>
              )}

              {activeTab === 'tareas' && (
                <TaskList visitId={selected.id} canComplete={canCompleteTask} canReview={canManage} />
              )}
            </div>

            {/* Panel footer actions */}
            {canManage && selected.status === 'Scheduled' && (
              <div className="p-4 border-t border-gray-100 space-y-2 flex-shrink-0">
                <button
                  onClick={() => { setEditing(selected); setShowForm(false) }}
                  className="w-full py-2.5 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl text-sm font-semibold transition flex items-center justify-center gap-2 shadow-lg shadow-indigo-200"
                >
                  <Pencil size={14} /> Editar visita
                </button>
                <button
                  onClick={() => { if (confirm(`¿Cancelar la visita a "${selected.pdvName}"?`)) cancelMut.mutate(selected.id) }}
                  disabled={cancelMut.isPending}
                  className="w-full py-2.5 bg-rose-50 hover:bg-rose-100 text-rose-600 rounded-xl text-sm font-medium transition disabled:opacity-50 flex items-center justify-center gap-2"
                >
                  <Trash2 size={14} /> Cancelar visita
                </button>
              </div>
            )}
          </>
        )}
      </div>
    </div>
  )
}

function VisitRow({ visit, isSelected, onClick }: { visit: Visit; isSelected: boolean; onClick: () => void }) {
  const sc = STATUS_ICONS[visit.status] ?? STATUS_ICONS.Scheduled
  const Icon = sc.icon

  const duration = visit.checkInAt && visit.checkOutAt
    ? Math.round((new Date(visit.checkOutAt).getTime() - new Date(visit.checkInAt).getTime()) / 60000)
    : null

  return (
    <button
      onClick={onClick}
      className={clsx(
        'w-full text-left bg-white rounded-2xl border p-4 transition-all duration-150',
        isSelected
          ? 'border-l-2 border-l-indigo-500 border-gray-100 bg-indigo-50/40 shadow-sm'
          : 'border-gray-100 hover:border-gray-200 hover:bg-gray-50 hover:shadow-sm'
      )}
    >
      <div className="flex items-start gap-4">
        <div className={clsx('w-9 h-9 rounded-xl flex items-center justify-center flex-shrink-0 mt-0.5', sc.iconBg)}>
          <Icon size={18} className={sc.iconColor} />
        </div>
        <div className="flex-1 min-w-0">
          <div className="flex items-start justify-between gap-2">
            <div className="min-w-0">
              <p className="font-semibold text-gray-900 truncate">{visit.pdvName}</p>
              <p className="text-sm text-gray-400 mt-0.5 truncate">{visit.pdvAddress}</p>
            </div>
            <StatusPill status={visit.status} />
          </div>
          <div className="flex items-center gap-4 mt-2 flex-wrap">
            <span className="text-xs font-medium text-gray-600">{visit.userName}</span>
            {visit.checkInAt && (
              <div className="flex items-center gap-1 text-xs text-gray-400">
                <Clock size={11} />
                <span>{new Date(visit.checkInAt).toLocaleTimeString('es-DO', { hour: '2-digit', minute: '2-digit' })}</span>
              </div>
            )}
            {duration != null && <span className="text-xs text-gray-400 tabular-nums">{duration} min</span>}
            {visit.checkInGeoWarning && <GeoWarningBadge distanceMeters={visit.checkInDistanceMeters} />}
            {visit.score != null && (
              <div className="flex items-center gap-1 text-xs">
                <Star size={11} className="text-amber-400 fill-amber-400" />
                <span className="font-semibold text-gray-700 tabular-nums">{visit.score}%</span>
              </div>
            )}
          </div>
          {visit.notes && <p className="text-xs text-gray-400 mt-1.5 italic truncate">"{visit.notes}"</p>}
        </div>
      </div>
    </button>
  )
}

function DetailRow({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <p className="text-xs font-medium text-gray-400 uppercase tracking-wide">{label}</p>
      <p className="text-sm font-medium text-gray-900 mt-0.5">{value}</p>
    </div>
  )
}

const TASK_TYPE_LABELS: Record<string, string> = {
  Photo: 'Foto', Checklist: 'Verificación', Numeric: 'Numérico', Text: 'Texto',
}

// ─── Visit Form ──────────────────────────────────────────────────────────────
function VisitForm({ visit, users, pdvs, taskTemplates, onSubmit, onCancel, loading }: {
  visit: Visit | null
  users: FieldUser[]
  pdvs: Pdv[]
  taskTemplates: TaskTemplate[]
  onSubmit: (data: CreateVisitRequest) => void
  onCancel: () => void
  loading: boolean
}) {
  const [form, setForm] = useState({
    userId: visit?.userId?.toString() ?? '',
    pointOfSaleId: visit?.pointOfSaleId?.toString() ?? '',
    plannedDate: visit?.plannedDate ?? new Date().toISOString().split('T')[0],
  })
  const [selectedTemplateIds, setSelectedTemplateIds] = useState<number[]>([])

  const set = (k: keyof typeof form, v: string) => setForm(f => ({ ...f, [k]: v }))

  function toggleTemplate(id: number) {
    setSelectedTemplateIds(prev =>
      prev.includes(id) ? prev.filter(x => x !== id) : [...prev, id]
    )
  }

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    onSubmit({
      userId: Number(form.userId),
      pointOfSaleId: Number(form.pointOfSaleId),
      plannedDate: form.plannedDate,
      taskTemplateIds: selectedTemplateIds.length > 0 ? selectedTemplateIds : undefined,
    })
  }

  const promoters = users.filter(u => u.role === 'Promoter')
  const isCreate = visit === null

  return (
    <form onSubmit={handleSubmit} className="bg-white rounded-2xl border border-indigo-200 shadow-sm p-5">
      <div className="flex items-center justify-between mb-4">
        <h3 className="font-bold text-gray-900">{visit ? 'Editar visita' : 'Nueva visita'}</h3>
        <button type="button" onClick={onCancel} className="p-1.5 text-gray-400 hover:text-gray-600 rounded-lg hover:bg-gray-100 transition">
          <X size={16} />
        </button>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <div>
          <label className="block text-xs font-medium text-gray-500 mb-1">Promotor *</label>
          <div className="relative">
            <select required value={form.userId} onChange={e => set('userId', e.target.value)}
              className="w-full px-3 py-2 pr-8 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500 appearance-none bg-white">
              <option value="">Seleccionar...</option>
              {promoters.map(u => <option key={u.id} value={u.id}>{u.name}</option>)}
            </select>
            <ChevronDown size={14} className="absolute right-2.5 top-1/2 -translate-y-1/2 text-gray-400 pointer-events-none" />
          </div>
        </div>
        <div>
          <label className="block text-xs font-medium text-gray-500 mb-1">PDV *</label>
          <div className="relative">
            <select required value={form.pointOfSaleId} onChange={e => set('pointOfSaleId', e.target.value)}
              className="w-full px-3 py-2 pr-8 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500 appearance-none bg-white">
              <option value="">Seleccionar...</option>
              {pdvs.map(p => <option key={p.id} value={p.id}>{p.name}</option>)}
            </select>
            <ChevronDown size={14} className="absolute right-2.5 top-1/2 -translate-y-1/2 text-gray-400 pointer-events-none" />
          </div>
        </div>
        <div>
          <label className="block text-xs font-medium text-gray-500 mb-1">Fecha planificada *</label>
          <input required type="date" value={form.plannedDate} onChange={e => set('plannedDate', e.target.value)}
            className="w-full px-3 py-2 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500" />
        </div>
      </div>

      {/* Task templates — only shown on create */}
      {isCreate && taskTemplates.length > 0 && (
        <div className="mt-4">
          <label className="block text-xs font-medium text-gray-500 mb-2">Tareas ad-hoc (opcional)</label>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 max-h-40 overflow-y-auto p-1">
            {taskTemplates.map(tmpl => (
              <label
                key={tmpl.id}
                className={clsx(
                  'flex items-start gap-2.5 p-2.5 rounded-xl border cursor-pointer transition text-sm',
                  selectedTemplateIds.includes(tmpl.id)
                    ? 'border-indigo-300 bg-indigo-50'
                    : 'border-gray-100 bg-gray-50 hover:border-gray-200'
                )}
              >
                <input
                  type="checkbox"
                  checked={selectedTemplateIds.includes(tmpl.id)}
                  onChange={() => toggleTemplate(tmpl.id)}
                  className="mt-0.5 w-4 h-4 rounded border-gray-300 text-indigo-600 focus:ring-indigo-500"
                />
                <div className="min-w-0">
                  <p className="font-medium text-gray-900 truncate">{tmpl.title}</p>
                  <p className="text-xs text-gray-400">{TASK_TYPE_LABELS[tmpl.type] ?? tmpl.type}{tmpl.isRequired ? ' · obligatoria' : ''}</p>
                </div>
              </label>
            ))}
          </div>
          {selectedTemplateIds.length > 0 && (
            <p className="text-xs text-indigo-600 mt-1.5">{selectedTemplateIds.length} tarea(s) seleccionada(s)</p>
          )}
        </div>
      )}

      <div className="flex justify-end gap-2 mt-4">
        <button type="button" onClick={onCancel}
          className="px-4 py-2 text-sm font-medium text-gray-700 bg-gray-100 hover:bg-gray-200 rounded-xl transition">
          Cancelar
        </button>
        <button type="submit" disabled={loading}
          className="px-4 py-2 text-sm font-semibold text-white bg-indigo-600 hover:bg-indigo-700 rounded-xl transition disabled:opacity-50">
          {loading ? 'Guardando...' : visit ? 'Guardar cambios' : 'Crear visita'}
        </button>
      </div>
    </form>
  )
}
