import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { getGoals, createGoal, updateGoal, deleteGoal, getUsers, type Goal, type CreateGoalPayload } from '../lib/api'
import { useState } from 'react'
import { Plus, Target, Pencil, Trash2, X, Check, ChevronDown } from 'lucide-react'
import { clsx } from 'clsx'

const GOAL_TYPES = ['VisitCoverage', 'PerfectStore', 'ProductPresence', 'Sales']
const GOAL_PERIODS = ['Daily', 'Weekly', 'Monthly']

const TYPE_CONFIG: Record<string, { label: string; color: string }> = {
  VisitCoverage:   { label: 'Cobertura de Visitas', color: 'bg-blue-100 text-blue-700' },
  PerfectStore:    { label: 'Tienda Perfecta',       color: 'bg-purple-100 text-purple-700' },
  ProductPresence: { label: 'Presencia de Producto', color: 'bg-emerald-100 text-emerald-700' },
  Sales:           { label: 'Ventas',                 color: 'bg-amber-100 text-amber-700' },
}

const PERIOD_CONFIG: Record<string, string> = {
  Daily: 'Diario', Weekly: 'Semanal', Monthly: 'Mensual',
}

const today = new Date().toISOString().slice(0, 10)

function progressColor(p: number) {
  if (p >= 80) return 'bg-emerald-500'
  if (p >= 50) return 'bg-amber-400'
  return 'bg-red-400'
}

export default function GoalsPage() {
  const qc = useQueryClient()
  const { data: goals = [], isLoading } = useQuery({ queryKey: ['goals'], queryFn: () => getGoals().then(r => r.data) })
  const { data: users = [] } = useQuery({ queryKey: ['users'], queryFn: () => getUsers().then(r => r.data) })

  const [showForm, setShowForm] = useState(false)
  const [editing, setEditing] = useState<Goal | null>(null)
  const [filterActive, setFilterActive] = useState<'all' | 'active' | 'inactive'>('active')

  // Create mutation
  const createMut = useMutation({
    mutationFn: createGoal,
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['goals'] }); setShowForm(false) },
  })

  // Update mutation
  const updateMut = useMutation({
    mutationFn: ({ id, data }: { id: number; data: Partial<Goal> }) => updateGoal(id, data),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['goals'] }); setEditing(null) },
  })

  // Delete mutation
  const deleteMut = useMutation({
    mutationFn: deleteGoal,
    onSuccess: () => qc.invalidateQueries({ queryKey: ['goals'] }),
  })

  const filtered = goals.filter(g => {
    if (filterActive === 'active') return g.isActive
    if (filterActive === 'inactive') return !g.isActive
    return true
  })

  return (
    <div className="p-6 max-w-5xl mx-auto">
      {/* Header */}
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Metas & Objetivos</h1>
          <p className="text-gray-500 text-sm">{goals.filter(g => g.isActive).length} metas activas</p>
        </div>
        <button
          onClick={() => { setShowForm(true); setEditing(null) }}
          className="flex items-center gap-2 px-4 py-2.5 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl text-sm font-semibold transition shadow-lg shadow-indigo-200"
        >
          <Plus size={16} /> Nueva Meta
        </button>
      </div>

      {/* Filter tabs */}
      <div className="flex gap-1 bg-gray-100 rounded-xl p-1 mb-6 w-fit">
        {(['active', 'inactive', 'all'] as const).map(f => (
          <button
            key={f}
            onClick={() => setFilterActive(f)}
            className={clsx('px-4 py-1.5 rounded-lg text-sm font-medium transition', filterActive === f ? 'bg-white text-gray-900 shadow-sm' : 'text-gray-500 hover:text-gray-700')}
          >
            {f === 'active' ? 'Activas' : f === 'inactive' ? 'Inactivas' : 'Todas'}
          </button>
        ))}
      </div>

      {/* Create / Edit form */}
      {(showForm || editing) && (
        <GoalForm
          goal={editing}
          users={users}
          onSubmit={(payload) => {
            if (editing) {
              updateMut.mutate({ id: editing.id, data: payload as Partial<Goal> })
            } else {
              createMut.mutate(payload as CreateGoalPayload)
            }
          }}
          onCancel={() => { setShowForm(false); setEditing(null) }}
          loading={createMut.isPending || updateMut.isPending}
        />
      )}

      {/* Goals list */}
      {isLoading ? (
        <div className="space-y-3">
          {[...Array(4)].map((_, i) => <div key={i} className="h-24 bg-gray-100 rounded-xl animate-pulse" />)}
        </div>
      ) : filtered.length === 0 ? (
        <div className="text-center py-16 text-gray-400">
          <Target size={48} className="mx-auto mb-3 opacity-20" />
          <p className="font-medium">No hay metas</p>
          <p className="text-sm mt-1">Crea una nueva meta para empezar a medir el equipo</p>
        </div>
      ) : (
        <div className="space-y-3">
          {filtered.map(goal => (
            <GoalCard
              key={goal.id}
              goal={goal}
              onEdit={() => { setEditing(goal); setShowForm(false) }}
              onToggle={() => updateMut.mutate({ id: goal.id, data: { isActive: !goal.isActive } })}
              onDelete={() => { if (confirm(`¿Eliminar "${goal.name}"?`)) deleteMut.mutate(goal.id) }}
            />
          ))}
        </div>
      )}
    </div>
  )
}

// ─── Goal Card ───────────────────────────────────────────────────────────────
function GoalCard({ goal, onEdit, onToggle, onDelete }: {
  goal: Goal
  onEdit: () => void
  onToggle: () => void
  onDelete: () => void
}) {
  const tc = TYPE_CONFIG[goal.type] ?? { label: goal.type, color: 'bg-gray-100 text-gray-600' }
  const progress = Math.round(goal.progressPercent)

  return (
    <div className={clsx('bg-white rounded-xl border p-5 transition', goal.isActive ? 'border-gray-100' : 'border-gray-100 opacity-60')}>
      <div className="flex items-start justify-between gap-4">
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2 flex-wrap mb-2">
            <span className="font-semibold text-gray-900">{goal.name}</span>
            <span className={clsx('text-xs px-2 py-0.5 rounded-full font-medium', tc.color)}>{tc.label}</span>
            <span className="text-xs px-2 py-0.5 bg-gray-100 text-gray-500 rounded-full">{PERIOD_CONFIG[goal.period] ?? goal.period}</span>
            {!goal.isActive && <span className="text-xs px-2 py-0.5 bg-gray-200 text-gray-500 rounded-full">Inactiva</span>}
          </div>

          {goal.assignedUserName && (
            <p className="text-xs text-gray-500 mb-2">Asignada a: <span className="font-medium text-gray-700">{goal.assignedUserName}</span></p>
          )}

          {/* Progress bar */}
          <div className="flex items-center gap-3">
            <div className="flex-1 h-2 bg-gray-100 rounded-full overflow-hidden">
              <div
                className={clsx('h-full rounded-full transition-all duration-500', progressColor(progress))}
                style={{ width: `${progress}%` }}
              />
            </div>
            <span className="text-sm font-bold text-gray-700 tabular-nums w-12 text-right">{progress}%</span>
          </div>
          <div className="flex items-center justify-between mt-1">
            <span className="text-xs text-gray-400">{goal.currentValue} / {goal.targetValue}</span>
            <span className="text-xs text-gray-400">{goal.startDate} → {goal.endDate}</span>
          </div>
        </div>

        {/* Actions */}
        <div className="flex items-center gap-1 flex-shrink-0">
          <button
            onClick={onEdit}
            className="p-2 text-gray-400 hover:text-indigo-600 hover:bg-indigo-50 rounded-lg transition"
            title="Editar"
          >
            <Pencil size={15} />
          </button>
          <button
            onClick={onToggle}
            className={clsx('p-2 rounded-lg transition', goal.isActive ? 'text-gray-400 hover:text-amber-600 hover:bg-amber-50' : 'text-gray-400 hover:text-emerald-600 hover:bg-emerald-50')}
            title={goal.isActive ? 'Desactivar' : 'Activar'}
          >
            {goal.isActive ? <X size={15} /> : <Check size={15} />}
          </button>
          <button
            onClick={onDelete}
            className="p-2 text-gray-400 hover:text-red-600 hover:bg-red-50 rounded-lg transition"
            title="Eliminar"
          >
            <Trash2 size={15} />
          </button>
        </div>
      </div>
    </div>
  )
}

// ─── Goal Form ───────────────────────────────────────────────────────────────
function GoalForm({ goal, users, onSubmit, onCancel, loading }: {
  goal: Goal | null
  users: { id: number; name: string; role: string }[]
  onSubmit: (data: CreateGoalPayload | Partial<Goal>) => void
  onCancel: () => void
  loading: boolean
}) {
  const [form, setForm] = useState({
    name: goal?.name ?? '',
    type: goal?.type ?? 'VisitCoverage',
    period: goal?.period ?? 'Monthly',
    targetValue: goal?.targetValue ?? 100,
    currentValue: goal?.currentValue ?? 0,
    userId: '',
    startDate: goal?.startDate ?? today,
    endDate: goal?.endDate ?? today.slice(0, 7) + '-30',
  })

  const set = (k: string, v: unknown) => setForm(f => ({ ...f, [k]: v }))

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    if (goal) {
      onSubmit({
        name: form.name,
        targetValue: Number(form.targetValue),
        currentValue: Number(form.currentValue),
        endDate: form.endDate,
      })
    } else {
      onSubmit({
        name: form.name,
        type: form.type,
        period: form.period,
        targetValue: Number(form.targetValue),
        userId: form.userId ? Number(form.userId) : undefined,
        startDate: form.startDate,
        endDate: form.endDate,
      })
    }
  }

  const promoters = users.filter(u => u.role === 'Promoter')

  return (
    <form onSubmit={handleSubmit} className="bg-white rounded-xl border border-indigo-200 shadow-lg shadow-indigo-50 p-6 mb-6">
      <div className="flex items-center justify-between mb-4">
        <h3 className="font-bold text-gray-900">{goal ? 'Editar meta' : 'Nueva meta'}</h3>
        <button type="button" onClick={onCancel} className="p-1.5 text-gray-400 hover:text-gray-600 rounded-lg">
          <X size={16} />
        </button>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div className="sm:col-span-2">
          <label className="block text-xs font-medium text-gray-500 mb-1">Nombre</label>
          <input
            required value={form.name} onChange={e => set('name', e.target.value)}
            className="w-full px-3 py-2 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
            placeholder="Ej: Cobertura de visitas - Enero"
          />
        </div>

        {!goal && (
          <>
            <div>
              <label className="block text-xs font-medium text-gray-500 mb-1">Tipo</label>
              <div className="relative">
                <select
                  value={form.type} onChange={e => set('type', e.target.value)}
                  className="w-full px-3 py-2 pr-8 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500 appearance-none bg-white"
                >
                  {GOAL_TYPES.map(t => <option key={t} value={t}>{TYPE_CONFIG[t]?.label ?? t}</option>)}
                </select>
                <ChevronDown size={14} className="absolute right-2.5 top-1/2 -translate-y-1/2 text-gray-400 pointer-events-none" />
              </div>
            </div>
            <div>
              <label className="block text-xs font-medium text-gray-500 mb-1">Período</label>
              <div className="relative">
                <select
                  value={form.period} onChange={e => set('period', e.target.value)}
                  className="w-full px-3 py-2 pr-8 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500 appearance-none bg-white"
                >
                  {GOAL_PERIODS.map(p => <option key={p} value={p}>{PERIOD_CONFIG[p]}</option>)}
                </select>
                <ChevronDown size={14} className="absolute right-2.5 top-1/2 -translate-y-1/2 text-gray-400 pointer-events-none" />
              </div>
            </div>
            <div>
              <label className="block text-xs font-medium text-gray-500 mb-1">Promotor (opcional)</label>
              <div className="relative">
                <select
                  value={form.userId} onChange={e => set('userId', e.target.value)}
                  className="w-full px-3 py-2 pr-8 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500 appearance-none bg-white"
                >
                  <option value="">Todo el equipo</option>
                  {promoters.map(u => <option key={u.id} value={u.id}>{u.name}</option>)}
                </select>
                <ChevronDown size={14} className="absolute right-2.5 top-1/2 -translate-y-1/2 text-gray-400 pointer-events-none" />
              </div>
            </div>
          </>
        )}

        <div>
          <label className="block text-xs font-medium text-gray-500 mb-1">Objetivo (valor)</label>
          <input
            required type="number" min="1" value={form.targetValue}
            onChange={e => set('targetValue', e.target.value)}
            className="w-full px-3 py-2 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
          />
        </div>

        {goal && (
          <div>
            <label className="block text-xs font-medium text-gray-500 mb-1">Progreso actual</label>
            <input
              type="number" min="0" value={form.currentValue}
              onChange={e => set('currentValue', e.target.value)}
              className="w-full px-3 py-2 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
            />
          </div>
        )}

        <div>
          <label className="block text-xs font-medium text-gray-500 mb-1">Fecha inicio</label>
          <input
            required type="date" value={form.startDate}
            onChange={e => set('startDate', e.target.value)}
            disabled={!!goal}
            className="w-full px-3 py-2 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500 disabled:bg-gray-50 disabled:text-gray-400"
          />
        </div>
        <div>
          <label className="block text-xs font-medium text-gray-500 mb-1">Fecha fin</label>
          <input
            required type="date" value={form.endDate}
            onChange={e => set('endDate', e.target.value)}
            className="w-full px-3 py-2 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
          />
        </div>
      </div>

      <div className="flex justify-end gap-2 mt-5">
        <button type="button" onClick={onCancel} className="px-4 py-2 text-sm font-medium text-gray-700 bg-gray-100 hover:bg-gray-200 rounded-xl transition">
          Cancelar
        </button>
        <button type="submit" disabled={loading} className="px-4 py-2 text-sm font-semibold text-white bg-indigo-600 hover:bg-indigo-700 rounded-xl transition disabled:opacity-50">
          {loading ? 'Guardando...' : goal ? 'Guardar cambios' : 'Crear meta'}
        </button>
      </div>
    </form>
  )
}
