import { MapPinOff } from 'lucide-react'

interface Props {
  distanceMeters?: number
  size?: 'sm' | 'md'
}

export default function GeoWarningBadge({ distanceMeters, size = 'sm' }: Props) {
  const padding = size === 'md' ? 'px-2.5 py-1 text-sm' : 'px-2 py-0.5 text-xs'
  const distLabel = distanceMeters != null ? `${Math.round(distanceMeters)}m` : ''
  return (
    <span
      className={`inline-flex items-center gap-1 rounded-full bg-amber-100 text-amber-700 font-medium ${padding}`}
      title={`Check-in fuera de zona${distLabel ? ` (${distLabel} del PDV)` : ''}`}
    >
      <MapPinOff size={size === 'md' ? 14 : 11} />
      {distLabel || 'Fuera de zona'}
    </span>
  )
}
