import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import {
  getItineraries, createItinerary, updateItinerary, deactivateItinerary, reactivateItinerary, previewItinerary,
  getUsers, getPdvs, getTaskTemplates,
  listItineraryTasks, createItineraryTask, updateItineraryTask, deleteItineraryTask,
  DAY_MASK_VALUES, DAY_LABELS_ES,
  type Itinerary, type CreateItineraryPayload, type FieldUser, type Pdv,
  type ItineraryTask, type CreateItineraryTaskPayload, type VisitTaskType, type TaskTemplate,
} from '../lib/api'
import { useState, useMemo, useEffect, useRef } from 'react'
import { Search, Plus, Calendar, Pencil, X, ChevronDown, ArrowRight } from 'lucide-react'
import { clsx } from 'clsx'
import { Link } from 'react-router-dom'

type ActiveFilter = 'all' | 'active' | 'inactive'

const DAY_LABELS_SHORT = DAY_LABELS_ES

function recurrenceSummary(mask: number, timeOfDay: string | null | undefined): string {
  const labels = DAY_MASK_VALUES
    .map((v, i) => ((mask & v) !== 0 ? DAY_LABELS_SHORT[i] : null))
    .filter(Boolean)
    .join(', ')
  return timeOfDay ? `${labels} · ${timeOfDay}` : labels
}

const TASK_TYPE_LABELS: Record<VisitTaskType, string> = {
  Photo: 'Foto', Checklist: 'Check', Numeric: 'Numérico', Text: 'Texto',
}

function ItineraryTaskPanel({ itineraryId, canManage }: { itineraryId: number; canManage: boolean }) {
  const qc = useQueryClient()
  const { data: tasks = [] } = useQuery({
    queryKey: ['itinerary-tasks', itineraryId],
    queryFn: () => listItineraryTasks(itineraryId).then(r => r.data),
  })

  const [showForm, setShowForm] = useState(false)
  const [editingTask, setEditingTask] = useState<ItineraryTask | null>(null)
  const [form, setForm] = useState<CreateItineraryTaskPayload>({
    order: 1, type: 'Checklist', title: '', isRequired: true,
  })

  const invalidate = () => qc.invalidateQueries({ queryKey: ['itinerary-tasks', itineraryId] })

  const createMut = useMutation({
    mutationFn: (data: CreateItineraryTaskPayload) => createItineraryTask(itineraryId, data),
    onSuccess: () => { invalidate(); setShowForm(false) },
  })
  const updateMut = useMutation({
    mutationFn: ({ id, data }: { id: number; data: CreateItineraryTaskPayload }) => updateItineraryTask(id, data),
    onSuccess: () => { invalidate(); setEditingTask(null) },
  })
  const deleteMut = useMutation({
    mutationFn: deleteItineraryTask,
    onSuccess: invalidate,
  })

  const openCreate = () => {
    setForm({ order: (tasks.length + 1), type: 'Checklist', title: '', isRequired: true })
    setShowForm(true)
    setEditingTask(null)
  }

  const openEdit = (t: ItineraryTask) => {
    setForm({ order: t.order, type: t.type, title: t.title, description: t.description ?? undefined, isRequired: t.isRequired, minPhotos: t.minPhotos ?? undefined, numericUnit: t.numericUnit ?? undefined })
    setEditingTask(t)
    setShowForm(false)
  }

  const submit = () => {
    if (!form.title.trim()) return
    if (editingTask) updateMut.mutate({ id: editingTask.id, data: form })
    else createMut.mutate(form)
  }

  return (
    <div className="mt-4 border-t pt-4">
      <div className="flex items-center justify-between mb-2">
        <span className="text-sm font-semibold text-gray-700">Tareas</span>
        {canManage && (
          <button onClick={openCreate} className="text-xs text-indigo-600 hover:underline flex items-center gap-1">
            <Plus size={12} /> Agregar
          </button>
        )}
      </div>

      {tasks.map(t => (
        <div key={t.id} className={clsx('flex items-start gap-2 py-1.5 border-b last:border-0', editingTask?.id === t.id && 'bg-indigo-50 rounded px-1')}>
          <span className={clsx('text-xs px-1.5 py-0.5 rounded font-medium shrink-0', {
            'bg-blue-100 text-blue-700': t.type === 'Photo',
            'bg-green-100 text-green-700': t.type === 'Checklist',
            'bg-amber-100 text-amber-700': t.type === 'Numeric',
            'bg-gray-100 text-gray-600': t.type === 'Text',
          })}>{TASK_TYPE_LABELS[t.type]}</span>
          <div className="flex-1 min-w-0">
            {editingTask?.id === t.id ? (
              <div className="flex flex-col gap-1">
                <input value={form.title} onChange={e => setForm(f => ({ ...f, title: e.target.value }))}
                  className="text-xs border rounded px-2 py-1 w-full" placeholder="Título" />
                <div className="flex gap-1">
                  <select value={form.type} onChange={e => setForm(f => ({ ...f, type: e.target.value as VisitTaskType }))}
                    className="text-xs border rounded px-1 py-1">
                    {(['Photo', 'Checklist', 'Numeric', 'Text'] as VisitTaskType[]).map(v => (
                      <option key={v} value={v}>{TASK_TYPE_LABELS[v]}</option>
                    ))}
                  </select>
                  <button onClick={submit} disabled={updateMut.isPending}
                    className="text-xs bg-indigo-600 text-white px-2 py-1 rounded hover:bg-indigo-700">
                    Guardar
                  </button>
                  <button onClick={() => setEditingTask(null)} className="text-xs text-gray-500 hover:underline">
                    Cancelar
                  </button>
                </div>
              </div>
            ) : (
              <span className="text-sm text-gray-800">{t.title}{!t.isRequired && <span className="text-xs text-gray-400 ml-1">(opcional)</span>}</span>
            )}
          </div>
          {canManage && editingTask?.id !== t.id && (
            <div className="flex gap-1 shrink-0">
              <button onClick={() => openEdit(t)} className="text-gray-400 hover:text-indigo-600"><Pencil size={13} /></button>
              <button onClick={() => deleteMut.mutate(t.id)} disabled={deleteMut.isPending}
                className="text-gray-400 hover:text-red-500"><X size={13} /></button>
            </div>
          )}
        </div>
      ))}

      {showForm && (
        <div className="mt-2 flex flex-col gap-1 bg-gray-50 rounded p-2">
          <input value={form.title} onChange={e => setForm(f => ({ ...f, title: e.target.value }))}
            className="text-xs border rounded px-2 py-1" placeholder="Título de la tarea" />
          <div className="flex gap-1">
            <select value={form.type} onChange={e => setForm(f => ({ ...f, type: e.target.value as VisitTaskType }))}
              className="text-xs border rounded px-1 py-1 flex-1">
              {(['Photo', 'Checklist', 'Numeric', 'Text'] as VisitTaskType[]).map(v => (
                <option key={v} value={v}>{TASK_TYPE_LABELS[v]}</option>
              ))}
            </select>
            <label className="flex items-center gap-1 text-xs text-gray-600">
              <input type="checkbox" checked={form.isRequired} onChange={e => setForm(f => ({ ...f, isRequired: e.target.checked }))} />
              Requerida
            </label>
          </div>
          {form.type === 'Photo' && (
            <input type="number" min={1} value={form.minPhotos ?? 1}
              onChange={e => setForm(f => ({ ...f, minPhotos: Number(e.target.value) }))}
              className="text-xs border rounded px-2 py-1" placeholder="Mín. fotos" />
          )}
          {form.type === 'Numeric' && (
            <input value={form.numericUnit ?? ''} onChange={e => setForm(f => ({ ...f, numericUnit: e.target.value }))}
              className="text-xs border rounded px-2 py-1" placeholder="Unidad (ej: unidades)" />
          )}
          <div className="flex gap-1">
            <button onClick={submit} disabled={createMut.isPending}
              className="text-xs bg-indigo-600 text-white px-2 py-1 rounded hover:bg-indigo-700">
              Guardar
            </button>
            <button onClick={() => setShowForm(false)} className="text-xs text-gray-500 hover:underline">Cancelar</button>
          </div>
        </div>
      )}
    </div>
  )
}

export default function ItinerariesPage() {
  const [search, setSearch] = useState('')
  const [userFilter, setUserFilter] = useState<number | ''>('')
  const [activeFilter, setActiveFilter] = useState<ActiveFilter>('all')
  const [selectedId, setSelectedId] = useState<number | null>(null)
  const [showForm, setShowForm] = useState(false)
  const [editing, setEditing] = useState<Itinerary | null>(null)

  const canManage = useMemo(() => {
    try {
      const u = JSON.parse(localStorage.getItem('user') || '{}') as { role?: string }
      return u.role === 'Director' || u.role === 'Supervisor'
    } catch { return false }
  }, [])

  const qc = useQueryClient()
  const { data = [], isLoading } = useQuery({
    queryKey: ['itineraries'],
    queryFn: () => getItineraries().then(r => r.data),
  })
  const selected = data.find(i => i.id === selectedId) ?? null

  const { data: users = [] } = useQuery({
    queryKey: ['users'],
    queryFn: () => getUsers().then(r => r.data),
  })
  const { data: pdvs = [] } = useQuery({
    queryKey: ['pdvs'],
    queryFn: () => getPdvs().then(r => r.data),
  })
  const { data: taskTemplates = [] } = useQuery({
    queryKey: ['task-templates'],
    queryFn: () => getTaskTemplates().then(r => r.data),
    enabled: canManage,
  })
  const createMut = useMutation({
    mutationFn: createItinerary,
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['itineraries'] }); setShowForm(false) },
  })
  const updateMut = useMutation({
    mutationFn: ({ id, data }: { id: number; data: CreateItineraryPayload }) => updateItinerary(id, data),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['itineraries'] }); setEditing(null); setSelectedId(null) },
  })
  const deactivateMut = useMutation({
    mutationFn: deactivateItinerary,
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['itineraries'] }); setSelectedId(null) },
  })
  const reactivateMut = useMutation({
    mutationFn: reactivateItinerary,
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['itineraries'] }); setSelectedId(null) },
  })

  const promoters = users.filter(u => u.role === 'Promoter')

  const filtered = data.filter(i => {
    const q = search.toLowerCase()
    const matchSearch = !q || i.name.toLowerCase().includes(q) || i.userName.toLowerCase().includes(q) || i.pdvName.toLowerCase().includes(q)
    const matchUser = userFilter === '' || i.userId === userFilter
    const matchActive = activeFilter === 'all' || (activeFilter === 'active' ? i.isActive : !i.isActive)
    return matchSearch && matchUser && matchActive
  })

  return (
    <div className="flex h-full">
      <div className="flex-1 overflow-y-auto p-6 space-y-5">
        {/* Header */}
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-2xl font-bold text-gray-900">Itinerarios</h1>
            <p className="text-gray-500 text-sm">{data.length} itinerarios programados</p>
          </div>
          {canManage && (
            <button
              onClick={() => { setShowForm(true); setEditing(null) }}
              className="flex items-center gap-2 px-4 py-2.5 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl text-sm font-semibold transition shadow-lg shadow-indigo-200"
            >
              <Plus size={16} /> Nuevo itinerario
            </button>
          )}
        </div>

        {/* Form */}
        {(showForm || editing) && (
          <ItineraryForm
            key={editing ? `edit-${editing.id}` : 'create'}
            itinerary={editing}
            promoters={promoters}
            pdvs={pdvs}
            taskTemplates={taskTemplates}
            onSubmit={payload => {
              if (editing) updateMut.mutate({ id: editing.id, data: payload })
              else createMut.mutate(payload)
            }}
            onCancel={() => { setShowForm(false); setEditing(null) }}
            loading={createMut.isPending || updateMut.isPending}
          />
        )}

        {/* Filters */}
        <div className="flex flex-wrap gap-3 items-center">
          <div className="relative flex-1 min-w-48">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" size={16} />
            <input
              type="text" placeholder="Buscar itinerario, mercaderista o PDV..."
              value={search} onChange={e => setSearch(e.target.value)}
              className="w-full pl-9 pr-4 py-2.5 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500 bg-white"
            />
          </div>
          <div className="relative">
            <select
              value={userFilter}
              onChange={e => setUserFilter(e.target.value === '' ? '' : Number(e.target.value))}
              className="px-3 py-2.5 pr-8 border border-gray-200 rounded-xl text-sm focus:outline-none bg-white text-gray-700 appearance-none"
            >
              <option value="">Todos los mercaderistas</option>
              {promoters.map(u => <option key={u.id} value={u.id}>{u.name}</option>)}
            </select>
            <ChevronDown size={14} className="absolute right-2.5 top-1/2 -translate-y-1/2 text-gray-400 pointer-events-none" />
          </div>
        </div>

        {/* Active tabs */}
        <div className="flex gap-2">
          {(['all', 'active', 'inactive'] as ActiveFilter[]).map(f => (
            <button key={f} onClick={() => setActiveFilter(f)}
              className={clsx('px-3 py-1.5 rounded-full text-xs font-medium transition',
                activeFilter === f ? 'bg-indigo-600 text-white' : 'bg-white border border-gray-200 text-gray-600 hover:bg-gray-50'
              )}>
              {f === 'all' ? 'Todos' : f === 'active' ? 'Activos' : 'Inactivos'}
            </button>
          ))}
        </div>

        {/* List */}
        {isLoading ? (
          <div className="space-y-3">
            {[...Array(4)].map((_, i) => <div key={i} className="h-24 bg-gray-100 rounded-xl animate-pulse" />)}
          </div>
        ) : (
          <div className="space-y-3">
            {filtered.map(itinerary => (
              <button
                key={itinerary.id}
                onClick={() => setSelectedId(selectedId === itinerary.id ? null : itinerary.id)}
                className={clsx(
                  'w-full bg-white border rounded-xl p-4 hover:shadow-md transition text-left',
                  selectedId === itinerary.id ? 'border-indigo-300 shadow-md shadow-indigo-50' : 'border-gray-100',
                  !itinerary.isActive && 'opacity-60'
                )}
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="w-9 h-9 bg-gradient-to-br from-indigo-400 to-purple-500 rounded-xl flex items-center justify-center text-white text-sm font-bold flex-shrink-0">
                      {itinerary.userName.charAt(0).toUpperCase()}
                    </div>
                    <div className="min-w-0">
                      <p className="font-semibold text-gray-900 text-sm truncate">{itinerary.name}</p>
                      <p className="text-xs text-gray-400 truncate">{itinerary.userName} · {itinerary.pdvName}</p>
                    </div>
                  </div>
                  <span className={clsx(
                    'text-xs px-2 py-0.5 rounded-full font-medium flex-shrink-0',
                    itinerary.isActive ? 'bg-emerald-100 text-emerald-700' : 'bg-gray-100 text-gray-500'
                  )}>
                    {itinerary.isActive ? 'Activo' : 'Inactivo'}
                  </span>
                </div>

                {/* Day pills */}
                <div className="flex gap-1 mt-3 flex-wrap">
                  {DAY_MASK_VALUES.map((v, idx) => (
                    <span key={v} className={clsx(
                      'text-xs px-2 py-0.5 rounded-full font-medium',
                      (itinerary.daysOfWeekMask & v) !== 0
                        ? 'bg-indigo-600 text-white'
                        : 'bg-gray-100 text-gray-400'
                    )}>
                      {DAY_LABELS_SHORT[idx]}
                    </span>
                  ))}
                  {itinerary.timeOfDay && (
                    <span className="text-xs px-2 py-0.5 rounded-full bg-gray-100 text-gray-500 font-medium ml-1">
                      {itinerary.timeOfDay}
                    </span>
                  )}
                </div>
              </button>
            ))}
            {filtered.length === 0 && (
              <div className="text-center py-16 text-gray-400">
                <Calendar size={32} className="mx-auto mb-3 opacity-40" />
                <p>No se encontraron itinerarios</p>
              </div>
            )}
          </div>
        )}
      </div>

      {/* Detail panel */}
      {selected && (
        <div className="w-80 border-l bg-white p-6 overflow-y-auto flex-shrink-0">
          <div className="mb-4">
            <h2 className="font-bold text-gray-900 text-lg leading-tight">{selected.name}</h2>
            <p className="text-sm text-gray-500 mt-0.5">{selected.pdvName}</p>
          </div>

          <div className="space-y-4">
            <DetailRow label="Mercaderista" value={selected.userName} />
            <div>
              <p className="text-xs font-medium text-gray-400 uppercase tracking-wide">Recurrencia</p>
              <p className="text-sm text-gray-900 mt-0.5 font-medium">{recurrenceSummary(selected.daysOfWeekMask, selected.timeOfDay)}</p>
            </div>
            <DetailRow label="Fecha inicio" value={selected.startDate} />
            {selected.endDate && <DetailRow label="Fecha fin" value={selected.endDate} />}

            <div>
              <p className="text-xs font-medium text-gray-400 uppercase tracking-wide">Estado</p>
              <span className={clsx('inline-flex items-center text-xs px-2.5 py-1 rounded-full font-medium mt-0.5',
                selected.isActive ? 'bg-emerald-100 text-emerald-700' : 'bg-gray-100 text-gray-500')}>
                {selected.isActive ? 'Activo' : 'Inactivo'}
              </span>
            </div>
          </div>

          {/* Upcoming visits */}
          {selected.upcoming.length > 0 && (
            <div className="mt-5">
              <p className="text-xs font-medium text-gray-400 uppercase tracking-wide mb-2">Próximas visitas</p>
              <div className="space-y-1">
                {selected.upcoming.map(date => (
                  <Link
                    key={date}
                    to={`/visits?date=${date}`}
                    className="flex items-center justify-between px-3 py-2 bg-indigo-50 hover:bg-indigo-100 rounded-xl text-sm text-indigo-700 font-medium transition"
                  >
                    <span>{new Date(date + 'T12:00:00').toLocaleDateString('es-DO', { weekday: 'short', month: 'short', day: 'numeric' })}</span>
                    <ArrowRight size={12} />
                  </Link>
                ))}
              </div>
            </div>
          )}

          <ItineraryTaskPanel itineraryId={selected.id} canManage={canManage} />

          {canManage && (
            <button
              onClick={() => { setEditing(selected); setShowForm(false) }}
              className="mt-6 w-full py-2.5 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl text-sm font-semibold transition flex items-center justify-center gap-2"
            >
              <Pencil size={14} /> Editar itinerario
            </button>
          )}
          {canManage && (
            <button
              onClick={() => deactivateMut.mutate(selected.id)}
              disabled={deactivateMut.isPending || !selected.isActive}
              className="mt-2 w-full py-2.5 bg-red-50 hover:bg-red-100 text-red-600 rounded-xl text-sm font-medium transition disabled:opacity-50"
            >
              {deactivateMut.isPending ? 'Desactivando...' : 'Desactivar itinerario'}
            </button>
          )}
          {canManage && !selected.isActive && (
            <button
              onClick={() => reactivateMut.mutate(selected.id)}
              disabled={reactivateMut.isPending || selected.isActive}
              className="mt-2 w-full py-2.5 bg-emerald-50 hover:bg-emerald-100 text-emerald-700 rounded-xl text-sm font-medium transition disabled:opacity-50"
            >
              {reactivateMut.isPending ? 'Reactivando...' : 'Reactivar itinerario'}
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

interface ItineraryFormProps {
  itinerary: Itinerary | null
  promoters: FieldUser[]
  pdvs: Pdv[]
  taskTemplates: TaskTemplate[]
  onSubmit: (data: CreateItineraryPayload) => void
  onCancel: () => void
  loading: boolean
}

function ItineraryForm({ itinerary, promoters, pdvs, taskTemplates, onSubmit, onCancel, loading }: ItineraryFormProps) {
  const today = new Date().toISOString().split('T')[0]
  const [form, setForm] = useState({
    name: itinerary?.name ?? '',
    userId: itinerary?.userId?.toString() ?? '',
    pointOfSaleId: itinerary?.pointOfSaleId?.toString() ?? '',
    daysOfWeekMask: itinerary?.daysOfWeekMask ?? 0,
    timeOfDay: itinerary?.timeOfDay ?? '',
    startDate: itinerary?.startDate ?? today,
    endDate: itinerary?.endDate ?? '',
  })
  const [selectedTemplateIds, setSelectedTemplateIds] = useState<number[]>([])
  const [preview, setPreview] = useState<string[]>([])
  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null)

  const set = <K extends keyof typeof form>(k: K, v: typeof form[K]) =>
    setForm(f => ({ ...f, [k]: v }))

  const toggleDay = (bit: number) =>
    set('daysOfWeekMask', (form.daysOfWeekMask ^ bit) as number)

  const toggleTemplate = (id: number) =>
    setSelectedTemplateIds(prev => prev.includes(id) ? prev.filter(x => x !== id) : [...prev, id])

  useEffect(() => {
    if (debounceRef.current) clearTimeout(debounceRef.current)
    debounceRef.current = setTimeout(() => {
      if (form.daysOfWeekMask === 0 || !form.startDate) { setPreview([]); return }
      previewItinerary({
        daysOfWeekMask: form.daysOfWeekMask,
        startDate: form.startDate,
        endDate: form.endDate || undefined,
      }).then(r => setPreview(r.data)).catch(() => setPreview([]))
    }, 300)
    return () => { if (debounceRef.current) clearTimeout(debounceRef.current) }
  }, [form.daysOfWeekMask, form.startDate, form.endDate])

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    if (!form.userId || !form.pointOfSaleId || form.daysOfWeekMask === 0) return
    onSubmit({
      userId: Number(form.userId),
      pointOfSaleId: Number(form.pointOfSaleId),
      name: form.name,
      daysOfWeekMask: form.daysOfWeekMask,
      timeOfDay: form.timeOfDay || undefined,
      startDate: form.startDate,
      endDate: form.endDate || undefined,
      taskTemplateIds: !itinerary && selectedTemplateIds.length > 0 ? selectedTemplateIds : undefined,
    })
  }

  return (
    <form onSubmit={handleSubmit} className="bg-white rounded-xl border border-indigo-200 shadow-sm p-5">
      <div className="flex items-center justify-between mb-4">
        <h3 className="font-bold text-gray-900">{itinerary ? 'Editar itinerario' : 'Nuevo itinerario'}</h3>
        <button type="button" onClick={onCancel} className="p-1.5 text-gray-400 hover:text-gray-600 rounded-lg">
          <X size={16} />
        </button>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <div className="sm:col-span-2">
          <label className="block text-xs font-medium text-gray-500 mb-1">Nombre *</label>
          <input required type="text" value={form.name} onChange={e => set('name', e.target.value)}
            className="w-full px-3 py-2 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500" />
        </div>

        <div>
          <label className="block text-xs font-medium text-gray-500 mb-1">Mercaderista *</label>
          <select required value={form.userId} onChange={e => set('userId', e.target.value)}
            className="w-full px-3 py-2 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500 bg-white">
            <option value="">Seleccionar...</option>
            {promoters.map(u => <option key={u.id} value={u.id}>{u.name}</option>)}
          </select>
        </div>

        <div>
          <label className="block text-xs font-medium text-gray-500 mb-1">Punto de venta *</label>
          <select required value={form.pointOfSaleId} onChange={e => set('pointOfSaleId', e.target.value)}
            className="w-full px-3 py-2 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500 bg-white">
            <option value="">Seleccionar...</option>
            {pdvs.map(p => <option key={p.id} value={p.id}>{p.name}</option>)}
          </select>
        </div>

        <div>
          <label className="block text-xs font-medium text-gray-500 mb-1">Hora (opcional)</label>
          <input type="time" value={form.timeOfDay} onChange={e => set('timeOfDay', e.target.value)}
            className="w-full px-3 py-2 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500" />
        </div>

        <div>
          <label className="block text-xs font-medium text-gray-500 mb-1">Fecha inicio *</label>
          <input required type="date" value={form.startDate} onChange={e => set('startDate', e.target.value)}
            className="w-full px-3 py-2 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500" />
        </div>

        <div>
          <label className="block text-xs font-medium text-gray-500 mb-1">Fecha fin (opcional)</label>
          <input type="date" value={form.endDate} onChange={e => set('endDate', e.target.value)}
            className="w-full px-3 py-2 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500" />
        </div>
      </div>

      {/* Day picker */}
      <div className="mt-3">
        <label className="block text-xs font-medium text-gray-500 mb-2">Días de la semana *</label>
        <div className="flex gap-1.5 flex-wrap">
          {DAY_MASK_VALUES.map((v, idx) => (
            <button
              key={v} type="button"
              onClick={() => toggleDay(v)}
              className={clsx(
                'px-3 py-1.5 rounded-full text-xs font-semibold transition',
                (form.daysOfWeekMask & v) !== 0
                  ? 'bg-indigo-600 text-white shadow-md shadow-indigo-200'
                  : 'bg-gray-100 text-gray-600 hover:bg-gray-200'
              )}
            >
              {DAY_LABELS_SHORT[idx]}
            </button>
          ))}
        </div>
      </div>

      {/* Preview */}
      {preview.length > 0 && (
        <div className="mt-3 px-3 py-2 bg-indigo-50 rounded-xl text-xs text-indigo-700">
          Se generarán <strong>{preview.length}</strong> visita{preview.length !== 1 ? 's' : ''} en los próximos 14 días
          <span className="text-indigo-400 ml-1">({preview[0]} → {preview[preview.length - 1]})</span>
        </div>
      )}
      {form.daysOfWeekMask !== 0 && form.startDate && preview.length === 0 && (
        <div className="mt-3 px-3 py-2 bg-gray-50 rounded-xl text-xs text-gray-500">
          No se generarán visitas en los próximos 14 días para los días seleccionados.
        </div>
      )}

      {/* Task template picker — only on create */}
      {!itinerary && taskTemplates.length > 0 && (
        <div className="mt-4">
          <label className="block text-xs font-medium text-gray-500 mb-2">Tareas del itinerario (opcional)</label>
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
            <p className="text-xs text-indigo-600 mt-1.5">{selectedTemplateIds.length} tarea(s) seleccionada(s) — se asignarán a cada visita generada</p>
          )}
        </div>
      )}

      <div className="flex justify-end gap-2 mt-4">
        <button type="button" onClick={onCancel}
          className="px-4 py-2 text-sm font-medium text-gray-700 bg-gray-100 hover:bg-gray-200 rounded-xl transition">
          Cancelar
        </button>
        <button type="submit" disabled={loading || form.daysOfWeekMask === 0}
          className="px-4 py-2 text-sm font-semibold text-white bg-indigo-600 hover:bg-indigo-700 rounded-xl transition disabled:opacity-50">
          {loading ? 'Guardando...' : itinerary ? 'Guardar cambios' : 'Crear itinerario'}
        </button>
      </div>
    </form>
  )
}
