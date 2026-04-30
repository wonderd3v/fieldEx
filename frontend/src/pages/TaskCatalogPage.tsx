import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import {
  getTaskTemplates, createTaskTemplate, updateTaskTemplate, deleteTaskTemplate,
  type TaskTemplate, type CreateTaskTemplatePayload, type VisitTaskType,
} from '../lib/api'
import { useState } from 'react'
import { Plus, Pencil, Trash2, X, ChevronDown, ClipboardCheck } from 'lucide-react'
import { clsx } from 'clsx'

const TASK_TYPES: VisitTaskType[] = ['Photo', 'Checklist', 'Numeric', 'Text']
const TASK_TYPE_LABELS: Record<VisitTaskType, string> = {
  Photo: 'Foto',
  Checklist: 'Lista de verificación',
  Numeric: 'Numérico',
  Text: 'Texto libre',
}
const TASK_TYPE_COLORS: Record<VisitTaskType, string> = {
  Photo: 'bg-sky-100 text-sky-700',
  Checklist: 'bg-emerald-100 text-emerald-700',
  Numeric: 'bg-amber-100 text-amber-700',
  Text: 'bg-purple-100 text-purple-700',
}

export default function TaskCatalogPage() {
  const [showForm, setShowForm] = useState(false)
  const [editing, setEditing] = useState<TaskTemplate | null>(null)

  const qc = useQueryClient()
  const { data = [], isLoading } = useQuery({
    queryKey: ['task-templates'],
    queryFn: () => getTaskTemplates().then(r => r.data),
  })

  const createMut = useMutation({
    mutationFn: createTaskTemplate,
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['task-templates'] }); setShowForm(false) },
  })
  const updateMut = useMutation({
    mutationFn: ({ id, data }: { id: number; data: CreateTaskTemplatePayload }) => updateTaskTemplate(id, data),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['task-templates'] }); setEditing(null) },
  })
  const deleteMut = useMutation({
    mutationFn: deleteTaskTemplate,
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['task-templates'] }) },
  })

  return (
    <div className="p-6 space-y-5 max-w-4xl">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Catálogo de Tareas</h1>
          <p className="text-gray-500 text-sm">{data.length} plantillas disponibles</p>
        </div>
        <button
          onClick={() => { setShowForm(true); setEditing(null) }}
          className="flex items-center gap-2 px-4 py-2.5 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl text-sm font-semibold transition shadow-lg shadow-indigo-200"
        >
          <Plus size={16} /> Nueva plantilla
        </button>
      </div>

      {(showForm || editing) && (
        <TaskTemplateForm
          key={editing ? `edit-${editing.id}` : 'create'}
          template={editing}
          onSubmit={(data) => {
            if (editing) updateMut.mutate({ id: editing.id, data })
            else createMut.mutate(data)
          }}
          onCancel={() => { setShowForm(false); setEditing(null) }}
          loading={createMut.isPending || updateMut.isPending}
        />
      )}

      {isLoading ? (
        <div className="space-y-3">
          {[...Array(4)].map((_, i) => <div key={i} className="h-16 bg-gray-100 rounded-xl animate-pulse" />)}
        </div>
      ) : data.length === 0 ? (
        <div className="text-center py-16 text-gray-400">
          <ClipboardCheck size={40} className="mx-auto mb-3 opacity-30" />
          <p>No hay plantillas de tareas. Crea la primera.</p>
        </div>
      ) : (
        <div className="bg-white rounded-2xl border border-gray-100 overflow-hidden">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-gray-100 bg-gray-50">
                <th className="px-4 py-3 text-left text-xs font-semibold text-gray-500 uppercase tracking-wide w-16">Orden</th>
                <th className="px-4 py-3 text-left text-xs font-semibold text-gray-500 uppercase tracking-wide">Título</th>
                <th className="px-4 py-3 text-left text-xs font-semibold text-gray-500 uppercase tracking-wide">Tipo</th>
                <th className="px-4 py-3 text-center text-xs font-semibold text-gray-500 uppercase tracking-wide">Requerido</th>
                <th className="px-4 py-3 text-center text-xs font-semibold text-gray-500 uppercase tracking-wide">Min. Fotos</th>
                <th className="px-4 py-3 text-right text-xs font-semibold text-gray-500 uppercase tracking-wide">Acciones</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-50">
              {data.map(tmpl => (
                <tr key={tmpl.id} className="hover:bg-gray-50 transition">
                  <td className="px-4 py-3 text-gray-500 font-mono">{tmpl.order}</td>
                  <td className="px-4 py-3">
                    <p className="font-medium text-gray-900">{tmpl.title}</p>
                    {tmpl.description && <p className="text-xs text-gray-400 mt-0.5 truncate max-w-xs">{tmpl.description}</p>}
                    {tmpl.numericUnit && <p className="text-xs text-gray-400 mt-0.5">Unidad: {tmpl.numericUnit}</p>}
                  </td>
                  <td className="px-4 py-3">
                    <span className={clsx('text-xs px-2.5 py-1 rounded-full font-medium', TASK_TYPE_COLORS[tmpl.type])}>
                      {TASK_TYPE_LABELS[tmpl.type]}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-center">
                    <span className={clsx('text-xs px-2 py-0.5 rounded-full font-medium',
                      tmpl.isRequired ? 'bg-red-100 text-red-600' : 'bg-gray-100 text-gray-500')}>
                      {tmpl.isRequired ? 'Sí' : 'No'}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-center text-gray-700">{tmpl.minPhotos ?? '—'}</td>
                  <td className="px-4 py-3">
                    <div className="flex items-center justify-end gap-1">
                      <button
                        onClick={() => { setEditing(tmpl); setShowForm(false) }}
                        className="p-1.5 text-gray-400 hover:text-indigo-600 hover:bg-indigo-50 rounded-lg transition"
                        title="Editar"
                      >
                        <Pencil size={14} />
                      </button>
                      <button
                        onClick={() => {
                          if (confirm(`¿Desactivar la plantilla "${tmpl.title}"?`)) deleteMut.mutate(tmpl.id)
                        }}
                        disabled={deleteMut.isPending}
                        className="p-1.5 text-gray-400 hover:text-red-600 hover:bg-red-50 rounded-lg transition disabled:opacity-50"
                        title="Desactivar"
                      >
                        <Trash2 size={14} />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  )
}

// ─── Form ──────────────────────────────────────────────────────────────────────
function TaskTemplateForm({ template, onSubmit, onCancel, loading }: {
  template: TaskTemplate | null
  onSubmit: (data: CreateTaskTemplatePayload) => void
  onCancel: () => void
  loading: boolean
}) {
  const [form, setForm] = useState({
    order: template?.order?.toString() ?? '0',
    type: (template?.type ?? 'Checklist') as VisitTaskType,
    title: template?.title ?? '',
    description: template?.description ?? '',
    isRequired: template?.isRequired ?? true,
    minPhotos: template?.minPhotos?.toString() ?? '0',
    numericUnit: template?.numericUnit ?? '',
  })

  const set = <K extends keyof typeof form>(k: K, v: typeof form[K]) =>
    setForm(f => ({ ...f, [k]: v }))

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    onSubmit({
      order: Number(form.order),
      type: form.type,
      title: form.title,
      description: form.description || null,
      isRequired: form.isRequired,
      minPhotos: form.minPhotos === '' ? null : Number(form.minPhotos),
      numericUnit: form.numericUnit || null,
    })
  }

  return (
    <form onSubmit={handleSubmit} className="bg-white rounded-xl border border-indigo-200 shadow-sm p-5">
      <div className="flex items-center justify-between mb-4">
        <h3 className="font-bold text-gray-900">{template ? 'Editar plantilla' : 'Nueva plantilla de tarea'}</h3>
        <button type="button" onClick={onCancel} className="p-1.5 text-gray-400 hover:text-gray-600 rounded-lg">
          <X size={16} />
        </button>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        {/* Title */}
        <div className="sm:col-span-2">
          <label className="block text-xs font-medium text-gray-500 mb-1">Título *</label>
          <input
            required
            type="text"
            value={form.title}
            onChange={e => set('title', e.target.value)}
            placeholder="ej. Foto de anaquel principal"
            className="w-full px-3 py-2 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
          />
        </div>

        {/* Type */}
        <div>
          <label className="block text-xs font-medium text-gray-500 mb-1">Tipo *</label>
          <div className="relative">
            <select
              value={form.type}
              onChange={e => set('type', e.target.value as VisitTaskType)}
              className="w-full px-3 py-2 pr-8 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500 appearance-none bg-white"
            >
              {TASK_TYPES.map(t => <option key={t} value={t}>{TASK_TYPE_LABELS[t]}</option>)}
            </select>
            <ChevronDown size={14} className="absolute right-2.5 top-1/2 -translate-y-1/2 text-gray-400 pointer-events-none" />
          </div>
        </div>

        {/* Order */}
        <div>
          <label className="block text-xs font-medium text-gray-500 mb-1">Orden</label>
          <input
            type="number"
            min={0}
            value={form.order}
            onChange={e => set('order', e.target.value)}
            className="w-full px-3 py-2 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
          />
        </div>

        {/* Description */}
        <div className="sm:col-span-2">
          <label className="block text-xs font-medium text-gray-500 mb-1">Descripción</label>
          <input
            type="text"
            value={form.description}
            onChange={e => set('description', e.target.value)}
            placeholder="Instrucciones opcionales para el promotor"
            className="w-full px-3 py-2 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
          />
        </div>

        {/* Min Photos */}
        <div>
          <label className="block text-xs font-medium text-gray-500 mb-1">Mín. fotos requeridas</label>
          <input
            type="number"
            min={0}
            value={form.minPhotos}
            onChange={e => set('minPhotos', e.target.value)}
            className="w-full px-3 py-2 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
          />
        </div>

        {/* Numeric Unit */}
        <div>
          <label className="block text-xs font-medium text-gray-500 mb-1">Unidad numérica</label>
          <input
            type="text"
            value={form.numericUnit}
            onChange={e => set('numericUnit', e.target.value)}
            placeholder="ej. cajas, unidades, %"
            disabled={form.type !== 'Numeric'}
            className="w-full px-3 py-2 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500 disabled:bg-gray-50 disabled:text-gray-400"
          />
        </div>

        {/* Is Required */}
        <div className="sm:col-span-2 flex items-center gap-3">
          <input
            id="isRequired"
            type="checkbox"
            checked={form.isRequired}
            onChange={e => set('isRequired', e.target.checked)}
            className="w-4 h-4 rounded border-gray-300 text-indigo-600 focus:ring-indigo-500"
          />
          <label htmlFor="isRequired" className="text-sm font-medium text-gray-700">
            Tarea obligatoria (el promotor debe completarla antes del check-out)
          </label>
        </div>
      </div>

      <div className="flex justify-end gap-2 mt-4">
        <button
          type="button"
          onClick={onCancel}
          className="px-4 py-2 text-sm font-medium text-gray-700 bg-gray-100 hover:bg-gray-200 rounded-xl transition"
        >
          Cancelar
        </button>
        <button
          type="submit"
          disabled={loading}
          className="px-4 py-2 text-sm font-semibold text-white bg-indigo-600 hover:bg-indigo-700 rounded-xl transition disabled:opacity-50"
        >
          {loading ? 'Guardando...' : template ? 'Guardar cambios' : 'Crear plantilla'}
        </button>
      </div>
    </form>
  )
}
