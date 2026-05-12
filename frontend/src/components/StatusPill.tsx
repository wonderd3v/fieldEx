import { clsx } from 'clsx'

const PILL_CONFIG: Record<string, { label: string; className: string }> = {
  // Visit statuses
  Scheduled:  { label: 'Programada',   className: 'bg-gray-100 text-gray-600' },
  InProgress: { label: 'En progreso',  className: 'bg-sky-100 text-sky-700' },
  Completed:  { label: 'Completada',   className: 'bg-emerald-100 text-emerald-700' },
  Justified:  { label: 'Justificada',  className: 'bg-amber-100 text-amber-700' },
  Missed:     { label: 'No realizada', className: 'bg-rose-100 text-rose-700' },
  Cancelled:  { label: 'Cancelada',    className: 'bg-rose-100 text-rose-700' },
  // Task statuses
  Pending:    { label: 'Pendiente',    className: 'bg-gray-100 text-gray-600' },
  Approved:   { label: 'Aprobada',     className: 'bg-emerald-100 text-emerald-700' },
  Rejected:   { label: 'Rechazada',    className: 'bg-rose-100 text-rose-700' },
}

export default function StatusPill({ status }: { status: string }) {
  const cfg = PILL_CONFIG[status]
  return (
    <span className={clsx(
      'inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-semibold',
      cfg?.className ?? 'bg-gray-100 text-gray-600'
    )}>
      {cfg?.label ?? status}
    </span>
  )
}
