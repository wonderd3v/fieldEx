import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { getPendingReviewVisits } from '../lib/api'
import TaskList from '../components/TaskList'
import GeoWarningBadge from '../components/GeoWarningBadge'
import { ChevronDown, ChevronRight, Clock } from 'lucide-react'

export default function ReviewQueuePage() {
  const [expandedId, setExpandedId] = useState<number | null>(null)

  const { data: visits = [], isLoading } = useQuery({
    queryKey: ['pending-review-visits'],
    queryFn: () => getPendingReviewVisits().then(r => r.data),
  })

  const totalTasks = visits.reduce((s, v) => s + v.tasksAwaitingReview, 0)

  return (
    <div className="p-6">
      <div className="mb-5">
        <h1 className="text-2xl font-bold text-gray-900">Cola de revisión</h1>
        <p className="text-sm text-gray-500 mt-1">
          {totalTasks === 0
            ? 'No hay tareas pendientes de revisión'
            : `${totalTasks} tarea${totalTasks !== 1 ? 's' : ''} pendiente${totalTasks !== 1 ? 's' : ''} de revisión`}
        </p>
      </div>

      {isLoading && <p className="text-sm text-gray-400">Cargando...</p>}

      {!isLoading && visits.length === 0 && (
        <div className="text-center py-16 text-gray-400">
          <Clock size={40} className="mx-auto mb-3 opacity-30" />
          <p className="text-sm">Todas las tareas han sido revisadas</p>
        </div>
      )}

      <div className="space-y-2">
        {visits.map(v => (
          <div key={v.id} className="bg-white rounded-xl border border-gray-100 overflow-hidden">
            <button
              type="button"
              className="w-full flex items-center justify-between p-4 hover:bg-gray-50 text-left"
              onClick={() => setExpandedId(expandedId === v.id ? null : v.id)}
            >
              <div className="flex items-center gap-3 min-w-0">
                {expandedId === v.id
                  ? <ChevronDown size={16} className="text-gray-400 shrink-0" />
                  : <ChevronRight size={16} className="text-gray-400 shrink-0" />}
                <div className="min-w-0">
                  <p className="text-sm font-semibold text-gray-900 truncate">{v.pdvName}</p>
                  <p className="text-xs text-gray-500">{v.userName} · {v.plannedDate}</p>
                </div>
              </div>
              <div className="ml-4 shrink-0 flex items-center gap-2">
                {v.checkInGeoWarning && <GeoWarningBadge distanceMeters={v.checkInDistanceMeters} />}
                <span className="flex items-center gap-1 text-xs font-medium bg-amber-100 text-amber-700 px-2 py-0.5 rounded-full">
                  <Clock size={11} />
                  {v.tasksAwaitingReview} pendiente{v.tasksAwaitingReview !== 1 ? 's' : ''}
                </span>
              </div>
            </button>

            {expandedId === v.id && (
              <div className="px-4 pb-4 border-t pt-3">
                <TaskList visitId={v.id} canComplete={false} canReview={true} />
              </div>
            )}
          </div>
        ))}
      </div>
    </div>
  )
}
