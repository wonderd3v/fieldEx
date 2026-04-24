import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import {
  listVisitTasks, completeVisitTask, approveVisitTask, rejectVisitTask,
  type VisitTask, type VisitTaskStatus,
} from '../lib/api'
import PhotoUpload from './PhotoUpload'
import { clsx } from 'clsx'
import { CheckCircle, Clock, XCircle } from 'lucide-react'
import { useState } from 'react'

const STATUS_CONFIG: Record<VisitTaskStatus, { label: string; icon: React.ReactNode; className: string }> = {
  Pending:   { label: 'Pendiente',  icon: <Clock size={13} />,        className: 'text-gray-500 bg-gray-100' },
  Completed: { label: 'Completada', icon: <CheckCircle size={13} />,  className: 'text-blue-700 bg-blue-100' },
  Approved:  { label: 'Aprobada',   icon: <CheckCircle size={13} />,  className: 'text-green-700 bg-green-100' },
  Rejected:  { label: 'Rechazada',  icon: <XCircle size={13} />,      className: 'text-red-700 bg-red-100' },
}

function TaskRow({
  task, visitId, canComplete, canReview,
}: {
  task: VisitTask
  visitId: number
  canComplete: boolean
  canReview: boolean
}) {
  const qc = useQueryClient()
  const [numVal, setNumVal] = useState(task.completedNumericValue?.toString() ?? '')
  const [textVal, setTextVal] = useState(task.completedTextValue ?? '')
  const [boolVal, setBoolVal] = useState(task.completedBool ?? false)
  const [rejectComment, setRejectComment] = useState('')
  const [showRejectForm, setShowRejectForm] = useState(false)

  const invalidate = () => {
    qc.invalidateQueries({ queryKey: ['visit-tasks', visitId] })
    qc.invalidateQueries({ queryKey: ['pending-review-visits'] })
  }

  const completeMut = useMutation({
    mutationFn: () => completeVisitTask({
      taskId: task.id,
      data: {
        numericValue: task.type === 'Numeric' ? parseFloat(numVal) : undefined,
        textValue: task.type === 'Text' ? textVal : undefined,
        completedBool: task.type === 'Checklist' ? boolVal : undefined,
      },
    }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['visit-tasks', visitId] }),
  })

  const approveMut = useMutation({
    mutationFn: () => approveVisitTask(task.id),
    onSuccess: invalidate,
  })

  const rejectMut = useMutation({
    mutationFn: () => rejectVisitTask(task.id, rejectComment),
    onSuccess: () => {
      invalidate()
      setShowRejectForm(false)
      setRejectComment('')
    },
  })

  const alreadyDone = task.status === 'Completed' || task.status === 'Approved'
  const cfg = STATUS_CONFIG[task.status]

  return (
    <div className="py-3 border-b last:border-0">
      <div className="flex items-start justify-between gap-2">
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2">
            <span className="text-sm font-medium text-gray-800">{task.title}</span>
            {!task.isRequired && <span className="text-xs text-gray-400">(opcional)</span>}
          </div>
          {task.description && <p className="text-xs text-gray-500 mt-0.5">{task.description}</p>}

          {task.status === 'Rejected' && task.reviewComment && (
            <p className="text-xs text-red-600 mt-1 bg-red-50 rounded px-2 py-1">
              Rechazada: {task.reviewComment}
            </p>
          )}

          {canComplete && !alreadyDone && (
            <div className="mt-2">
              {task.type === 'Checklist' && (
                <label className="flex items-center gap-2 text-sm cursor-pointer">
                  <input type="checkbox" checked={boolVal} onChange={e => setBoolVal(e.target.checked)}
                    className="rounded" />
                  Completado
                </label>
              )}
              {task.type === 'Numeric' && (
                <div className="flex items-center gap-2">
                  <input type="number" value={numVal} onChange={e => setNumVal(e.target.value)}
                    className="border rounded px-2 py-1 text-sm w-24" placeholder="0" />
                  {task.numericUnit && <span className="text-xs text-gray-500">{task.numericUnit}</span>}
                </div>
              )}
              {task.type === 'Text' && (
                <textarea value={textVal} onChange={e => setTextVal(e.target.value)}
                  className="border rounded px-2 py-1 text-sm w-full" rows={2} placeholder="Descripción..." />
              )}
            </div>
          )}

          {task.type === 'Photo' && (
            <PhotoUpload
              taskId={task.id}
              visitId={visitId}
              photos={task.photos}
              minPhotos={task.minPhotos}
              disabled={!canComplete || alreadyDone}
            />
          )}

          {canComplete && !alreadyDone && (task.type !== 'Photo' || task.photos.length > 0) && (
            <button
              type="button"
              onClick={() => completeMut.mutate()}
              disabled={completeMut.isPending}
              className="mt-2 text-xs bg-indigo-600 text-white px-3 py-1 rounded hover:bg-indigo-700 disabled:opacity-50"
            >
              {completeMut.isPending ? 'Guardando...' : 'Marcar completada'}
            </button>
          )}

          {canReview && task.status === 'Completed' && (
            <div className="mt-2">
              {!showRejectForm ? (
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => approveMut.mutate()}
                    disabled={approveMut.isPending}
                    className="text-xs bg-green-600 text-white px-3 py-1 rounded hover:bg-green-700 disabled:opacity-50"
                  >
                    {approveMut.isPending ? 'Aprobando...' : 'Aprobar'}
                  </button>
                  <button
                    type="button"
                    onClick={() => setShowRejectForm(true)}
                    className="text-xs bg-red-600 text-white px-3 py-1 rounded hover:bg-red-700"
                  >
                    Rechazar
                  </button>
                </div>
              ) : (
                <div className="flex flex-col gap-1.5">
                  <textarea
                    value={rejectComment}
                    onChange={e => setRejectComment(e.target.value)}
                    className="border rounded px-2 py-1 text-sm w-full"
                    rows={2}
                    placeholder="Motivo del rechazo (requerido)..."
                    autoFocus
                  />
                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={() => rejectMut.mutate()}
                      disabled={!rejectComment.trim() || rejectMut.isPending}
                      className="text-xs bg-red-600 text-white px-3 py-1 rounded hover:bg-red-700 disabled:opacity-50"
                    >
                      {rejectMut.isPending ? 'Rechazando...' : 'Confirmar rechazo'}
                    </button>
                    <button
                      type="button"
                      onClick={() => { setShowRejectForm(false); setRejectComment('') }}
                      className="text-xs text-gray-500 hover:underline"
                    >
                      Cancelar
                    </button>
                  </div>
                </div>
              )}
            </div>
          )}
        </div>

        <span className={clsx('flex items-center gap-1 text-xs px-2 py-0.5 rounded-full shrink-0 font-medium', cfg.className)}>
          {cfg.icon}{cfg.label}
        </span>
      </div>
    </div>
  )
}

interface Props {
  visitId: number
  canComplete: boolean
  canReview?: boolean
}

export default function TaskList({ visitId, canComplete, canReview = false }: Props) {
  const { data: tasks = [], isLoading } = useQuery({
    queryKey: ['visit-tasks', visitId],
    queryFn: () => listVisitTasks(visitId).then(r => r.data),
  })

  if (isLoading) return <p className="text-sm text-gray-400 py-2">Cargando tareas...</p>
  if (tasks.length === 0) return <p className="text-sm text-gray-400 py-2">No hay tareas para esta visita.</p>

  const total = tasks.filter(t => t.isRequired).length
  const done = tasks.filter(t => t.isRequired && (t.status === 'Completed' || t.status === 'Approved')).length

  return (
    <div>
      <p className="text-xs text-gray-500 mb-2">{done}/{total} tareas requeridas completadas</p>
      {tasks.map(t => (
        <TaskRow key={`${t.id}-${t.status}`} task={t} visitId={visitId} canComplete={canComplete} canReview={canReview} />
      ))}
    </div>
  )
}
