import { useState, useEffect, useRef } from 'react'
import { useQuery } from '@tanstack/react-query'
import {
  getExecutedTasks,
  getUsers,
  getPdvs,
  type ExecutedTask,
  type ExecutedTaskFilters,
} from '../lib/api'
import { ChevronDown, ChevronRight, ClipboardList } from 'lucide-react'
import { clsx } from 'clsx'

const STATUS_LABELS: Record<string, string> = {
  Completed: 'Completada',
  Approved: 'Aprobada',
  Rejected: 'Rechazada',
}

const STATUS_COLORS: Record<string, string> = {
  Completed: 'bg-blue-100 text-blue-700',
  Approved: 'bg-emerald-100 text-emerald-700',
  Rejected: 'bg-red-100 text-red-700',
}

const TYPE_LABELS: Record<string, string> = {
  Photo: 'Foto',
  Checklist: 'Checklist',
  Numeric: 'Numérico',
  Text: 'Texto',
}

function AuthedImg({ src, alt }: { src: string; alt: string }) {
  const [blobUrl, setBlobUrl] = useState<string | null>(null)
  const blobUrlRef = useRef<string | null>(null)

  useEffect(() => {
    const token = localStorage.getItem('token')
    let active = true
    fetch(src, { headers: { Authorization: `Bearer ${token}` } })
      .then(r => r.blob())
      .then(b => {
        if (active) {
          const url = URL.createObjectURL(b)
          blobUrlRef.current = url
          setBlobUrl(url)
        }
      })
      .catch(() => {})
    return () => {
      active = false
      if (blobUrlRef.current) {
        URL.revokeObjectURL(blobUrlRef.current)
        blobUrlRef.current = null
      }
    }
  }, [src])

  if (!blobUrl) {
    return <div className="w-24 h-24 bg-gray-100 rounded-lg animate-pulse" />
  }

  return (
    <img
      src={blobUrl}
      alt={alt}
      className="w-24 h-24 object-cover rounded-lg border border-gray-200 cursor-pointer hover:opacity-90"
      onClick={() => window.open(blobUrl, '_blank')}
    />
  )
}

function TaskRow({ task }: { task: ExecutedTask }) {
  const [expanded, setExpanded] = useState(false)
  const hasDetail =
    task.photoPaths.length > 0 ||
    task.numericValue != null ||
    task.textValue != null ||
    task.checklistValue != null ||
    task.reviewComment != null

  return (
    <div className="bg-white rounded-xl border border-gray-100 overflow-hidden">
      <button
        type="button"
        className="w-full flex items-center gap-3 px-4 py-3 hover:bg-gray-50 text-left"
        onClick={() => setExpanded(e => !e)}
        disabled={!hasDetail}
      >
        {hasDetail ? (
          expanded
            ? <ChevronDown size={15} className="text-gray-400 shrink-0" />
            : <ChevronRight size={15} className="text-gray-400 shrink-0" />
        ) : (
          <span className="w-[15px] shrink-0" />
        )}

        {/* Fecha */}
        <span className="w-24 shrink-0 text-xs text-gray-500">{task.visitDate}</span>

        {/* Promoter */}
        <span className="w-36 shrink-0 text-sm font-medium text-gray-800 truncate">{task.promoterName}</span>

        {/* PDV */}
        <span className="flex-1 min-w-0 text-sm text-gray-700 truncate">
          {task.pdvName}
          {task.pdvCode ? <span className="ml-1 text-xs text-gray-400">({task.pdvCode})</span> : null}
        </span>

        {/* Tarea */}
        <span className="flex-1 min-w-0 text-sm text-gray-700 truncate">{task.taskTitle}</span>

        {/* Tipo */}
        <span className="w-20 shrink-0 text-xs text-gray-500">{TYPE_LABELS[task.taskType] ?? task.taskType}</span>

        {/* Estado */}
        <span className={clsx('shrink-0 px-2 py-0.5 rounded-full text-xs font-medium', STATUS_COLORS[task.taskStatus] ?? 'bg-gray-100 text-gray-600')}>
          {STATUS_LABELS[task.taskStatus] ?? task.taskStatus}
        </span>
      </button>

      {expanded && hasDetail && (
        <div className="px-4 pb-4 border-t pt-3 space-y-3">
          {/* Values */}
          {(task.numericValue != null || task.textValue != null || task.checklistValue != null) && (
            <div className="text-sm text-gray-700 space-y-1">
              {task.numericValue != null && (
                <p><span className="font-medium text-gray-500">Valor numérico:</span> {task.numericValue}</p>
              )}
              {task.textValue != null && (
                <p><span className="font-medium text-gray-500">Respuesta:</span> {task.textValue}</p>
              )}
              {task.checklistValue != null && (
                <p><span className="font-medium text-gray-500">Checklist:</span> {task.checklistValue}</p>
              )}
            </div>
          )}

          {/* Review comment */}
          {task.reviewComment && (
            <div className={clsx(
              'text-sm px-3 py-2 rounded-lg',
              task.taskStatus === 'Rejected' ? 'bg-red-50 text-red-700' : 'bg-emerald-50 text-emerald-700'
            )}>
              <span className="font-medium">Comentario del revisor:</span> {task.reviewComment}
            </div>
          )}

          {/* Photos */}
          {task.photoPaths.length > 0 && (
            <div>
              <p className="text-xs font-medium text-gray-500 mb-2">Fotos ({task.photoPaths.length})</p>
              <div className="flex flex-wrap gap-2">
                {task.photoPaths.map((path, i) => (
                  <AuthedImg key={path} src={path} alt={`Foto ${i + 1}`} />
                ))}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  )
}

export default function ExecutedTasksPage() {
  const [filters, setFilters] = useState<ExecutedTaskFilters>({})
  const [activeFilters, setActiveFilters] = useState<ExecutedTaskFilters>({})

  const { data: users = [] } = useQuery({
    queryKey: ['users'],
    queryFn: () => getUsers().then(r => r.data),
  })

  const { data: pdvs = [] } = useQuery({
    queryKey: ['pdvs'],
    queryFn: () => getPdvs().then(r => r.data),
  })

  const { data: tasks = [], isLoading, isFetching } = useQuery({
    queryKey: ['executed-tasks', activeFilters],
    queryFn: () => {
      const params: ExecutedTaskFilters = {}
      if (activeFilters.dateFrom) params.dateFrom = activeFilters.dateFrom
      if (activeFilters.dateTo) params.dateTo = activeFilters.dateTo
      if (activeFilters.userId) params.userId = activeFilters.userId
      if (activeFilters.pointOfSaleId) params.pointOfSaleId = activeFilters.pointOfSaleId
      if (activeFilters.status) params.status = activeFilters.status
      return getExecutedTasks(params).then(r => r.data)
    },
  })

  const search = () => setActiveFilters({ ...filters })

  const promoters = users.filter(u => u.role === 'Promoter')

  return (
    <div className="p-6 max-w-6xl">
      <div className="mb-5">
        <h1 className="text-2xl font-bold text-gray-900">Tareas Ejecutadas</h1>
        <p className="text-sm text-gray-500 mt-1">Historial de tareas completadas, aprobadas y rechazadas</p>
      </div>

      {/* Filter bar */}
      <div className="bg-white rounded-xl border border-gray-100 p-4 mb-4">
        <div className="flex flex-wrap gap-3 items-end">
          {/* Date from */}
          <div>
            <label className="block text-xs font-medium text-gray-500 mb-1">Desde</label>
            <input
              type="date"
              value={filters.dateFrom ?? ''}
              onChange={e => setFilters(f => ({ ...f, dateFrom: e.target.value || undefined }))}
              className="text-sm border border-gray-200 rounded-lg px-3 py-1.5 focus:outline-none focus:ring-2 focus:ring-indigo-300"
            />
          </div>

          {/* Date to */}
          <div>
            <label className="block text-xs font-medium text-gray-500 mb-1">Hasta</label>
            <input
              type="date"
              value={filters.dateTo ?? ''}
              onChange={e => setFilters(f => ({ ...f, dateTo: e.target.value || undefined }))}
              className="text-sm border border-gray-200 rounded-lg px-3 py-1.5 focus:outline-none focus:ring-2 focus:ring-indigo-300"
            />
          </div>

          {/* Promoter */}
          <div>
            <label className="block text-xs font-medium text-gray-500 mb-1">Promotor</label>
            <select
              value={filters.userId ?? ''}
              onChange={e => setFilters(f => ({ ...f, userId: e.target.value ? Number(e.target.value) : undefined }))}
              className="text-sm border border-gray-200 rounded-lg px-3 py-1.5 focus:outline-none focus:ring-2 focus:ring-indigo-300 bg-white"
            >
              <option value="">Todos</option>
              {promoters.map(u => (
                <option key={u.id} value={u.id}>{u.name}</option>
              ))}
            </select>
          </div>

          {/* PDV */}
          <div>
            <label className="block text-xs font-medium text-gray-500 mb-1">PDV</label>
            <select
              value={filters.pointOfSaleId ?? ''}
              onChange={e => setFilters(f => ({ ...f, pointOfSaleId: e.target.value ? Number(e.target.value) : undefined }))}
              className="text-sm border border-gray-200 rounded-lg px-3 py-1.5 focus:outline-none focus:ring-2 focus:ring-indigo-300 bg-white"
            >
              <option value="">Todos</option>
              {pdvs.map(p => (
                <option key={p.id} value={p.id}>{p.name}</option>
              ))}
            </select>
          </div>

          {/* Status */}
          <div>
            <label className="block text-xs font-medium text-gray-500 mb-1">Estado</label>
            <select
              value={filters.status ?? ''}
              onChange={e => setFilters(f => ({ ...f, status: e.target.value || undefined }))}
              className="text-sm border border-gray-200 rounded-lg px-3 py-1.5 focus:outline-none focus:ring-2 focus:ring-indigo-300 bg-white"
            >
              <option value="">Todos</option>
              <option value="Completed">Completada</option>
              <option value="Approved">Aprobada</option>
              <option value="Rejected">Rechazada</option>
            </select>
          </div>

          {/* Search button */}
          <button
            type="button"
            onClick={search}
            disabled={isFetching}
            className="px-4 py-1.5 bg-indigo-600 text-white text-sm font-medium rounded-lg hover:bg-indigo-700 disabled:opacity-50 transition"
          >
            {isFetching ? 'Buscando…' : 'Buscar'}
          </button>
        </div>
      </div>

      {/* Table header */}
      {tasks.length > 0 && (
        <div className="hidden md:flex items-center gap-3 px-7 py-2 text-xs font-semibold text-gray-400 uppercase tracking-wide">
          <span className="w-24 shrink-0">Fecha</span>
          <span className="w-36 shrink-0">Promotor</span>
          <span className="flex-1 min-w-0">PDV</span>
          <span className="flex-1 min-w-0">Tarea</span>
          <span className="w-20 shrink-0">Tipo</span>
          <span className="shrink-0 w-24 text-right">Estado</span>
        </div>
      )}

      {/* Loading */}
      {isLoading && <p className="text-sm text-gray-400 py-4">Cargando...</p>}

      {/* Empty state */}
      {!isLoading && tasks.length === 0 && (
        <div className="text-center py-20 text-gray-400">
          <ClipboardList size={40} className="mx-auto mb-3 opacity-30" />
          <p className="text-sm">No se encontraron tareas con los filtros aplicados</p>
        </div>
      )}

      {/* Results */}
      <div className="space-y-2">
        {tasks.map(t => (
          <TaskRow key={t.taskId} task={t} />
        ))}
      </div>

      {/* Count */}
      {tasks.length > 0 && (
        <p className="text-xs text-gray-400 mt-3 text-right">
          {tasks.length} tarea{tasks.length !== 1 ? 's' : ''} encontrada{tasks.length !== 1 ? 's' : ''}
        </p>
      )}
    </div>
  )
}
