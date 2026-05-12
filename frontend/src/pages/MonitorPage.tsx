import { useQuery, useQueryClient } from '@tanstack/react-query'
import { getVisits, getUsers, getPdvs, ROLE_LABELS, type Visit, type FieldUser, type Pdv } from '../lib/api'
import { useState, useCallback, useMemo } from 'react'
import { MapContainer, TileLayer, Marker, Popup } from 'react-leaflet'
import L from 'leaflet'
import { RefreshCw, Wifi, WifiOff } from 'lucide-react'
import GeoWarningBadge from '../components/GeoWarningBadge'
import { clsx } from 'clsx'
import { useMonitorHub, type VisitStatusChangedEvent } from '../hooks/useMonitorHub'

// Fix Leaflet default icons (same fix as PdvsPage)
delete (L.Icon.Default.prototype as unknown as Record<string, unknown>)._getIconUrl
L.Icon.Default.mergeOptions({
  iconRetinaUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon-2x.png',
  iconUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon.png',
  shadowUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-shadow.png',
})

type MercaderistaStatus = 'CheckedIn' | 'Scheduled' | 'Overdue' | 'Offline'

interface MercaderistaState {
  user: FieldUser
  status: MercaderistaStatus
  pdvName?: string
  latitude?: number
  longitude?: number
  lastEventAt?: string
  checkInGeoWarning?: boolean
  checkInDistanceMeters?: number
}

const STATUS_CONFIG: Record<MercaderistaStatus, { label: string; color: string; markerColor: string }> = {
  CheckedIn: { label: 'En tienda',   color: 'bg-emerald-100 text-emerald-700', markerColor: '#10b981' },
  Scheduled: { label: 'Programado',  color: 'bg-sky-100 text-sky-700',         markerColor: '#0ea5e9' },
  Overdue:   { label: 'Atrasado',    color: 'bg-amber-100 text-amber-700',     markerColor: '#f59e0b' },
  Offline:   { label: 'Sin visitas', color: 'bg-gray-100 text-gray-600',       markerColor: '#9ca3af' },
}

function timeAgo(isoOrDate: string | undefined): string | undefined {
  if (!isoOrDate) return undefined
  const ms = Date.now() - new Date(isoOrDate).getTime()
  const mins = Math.floor(ms / 60000)
  if (mins < 1) return 'ahora'
  if (mins < 60) return `hace ${mins} min`
  const hrs = Math.floor(mins / 60)
  if (hrs < 24) return `hace ${hrs} h`
  return `hace ${Math.floor(hrs / 24)} d`
}

function makeMarker(color: string) {
  return L.divIcon({
    className: '',
    html: `<div style="width:14px;height:14px;border-radius:50%;background:${color};border:2px solid white;box-shadow:0 1px 4px rgba(0,0,0,0.4)"></div>`,
    iconSize: [14, 14],
    iconAnchor: [7, 7],
  })
}

function deriveStatus(user: FieldUser, visits: Visit[], pdvs: Pdv[]): MercaderistaState {
  const userVisits = visits.filter(v => v.userId === user.id)
  const inProgress = userVisits.find(v => v.status === 'InProgress')

  if (inProgress) {
    const pdv = pdvs.find(p => p.id === inProgress.pointOfSaleId)
    return {
      user,
      status: 'CheckedIn',
      pdvName: inProgress.pdvName,
      latitude: pdv?.latitude,
      longitude: pdv?.longitude,
      lastEventAt: inProgress.checkInAt,
      checkInGeoWarning: inProgress.checkInGeoWarning,
      checkInDistanceMeters: inProgress.checkInDistanceMeters,
    }
  }

  const scheduled = userVisits.find(v => v.status === 'Scheduled')
  if (scheduled) {
    const pdv = pdvs.find(p => p.id === scheduled.pointOfSaleId)
    // plannedDate is a date-only string; assume visits are due by 09:00 local time.
    // A visit is Overdue if >30 min have elapsed past that threshold without a check-in.
    const plannedMs = new Date(scheduled.plannedDate + 'T09:00:00').getTime()
    const isOverdue = Date.now() - plannedMs > 30 * 60 * 1000
    return {
      user,
      status: isOverdue ? 'Overdue' : 'Scheduled',
      pdvName: scheduled.pdvName,
      latitude: pdv?.latitude,
      longitude: pdv?.longitude,
      lastEventAt: scheduled.plannedDate,
    }
  }

  return { user, status: 'Offline' }
}

export default function MonitorPage() {
  const today = new Date().toISOString().slice(0, 10)
  const qc = useQueryClient()
  const [isConnected, setIsConnected] = useState(false)

  const { data: visits = [], refetch: refetchVisits } = useQuery({
    queryKey: ['visits', today],
    queryFn: () => getVisits(today).then(r => r.data),
  })

  const { data: users = [] } = useQuery({
    queryKey: ['users'],
    queryFn: () => getUsers().then(r => r.data),
  })

  const { data: pdvs = [] } = useQuery({
    queryKey: ['pdvs'],
    queryFn: () => getPdvs().then(r => r.data),
  })

  const handleEvent = useCallback((event: VisitStatusChangedEvent) => {
    // Update only the affected visit in the cache — no full refetch
    qc.setQueryData<Visit[]>(['visits', today], prev => {
      if (!prev) return prev
      const idx = prev.findIndex(v => v.id === event.visitId)
      if (idx === -1) {
        // Visit not in cache (created after initial fetch) — fall back to full refetch
        qc.invalidateQueries({ queryKey: ['visits', today] })
        return prev
      }
      return prev.map(v => {
        if (v.id !== event.visitId) return v
        const timestamps = event.status === 'InProgress'
          ? { checkInAt: event.timestamp }
          : { checkOutAt: event.timestamp }
        return { ...v, status: event.status, ...timestamps }
      })
    })
  }, [qc, today])

  const handleConnectionChange = useCallback((connected: boolean) => {
    setIsConnected(connected)
  }, [])

  useMonitorHub(handleEvent, handleConnectionChange)

  const mercaderistas = useMemo(
    () => users.filter(u => u.role === 'Promoter').map(u => deriveStatus(u, visits, pdvs)),
    [users, visits, pdvs]
  )

  const handleRefresh = () => {
    refetchVisits()
    qc.invalidateQueries({ queryKey: ['users'] })
    qc.invalidateQueries({ queryKey: ['pdvs'] })
  }

  const mappable = mercaderistas.filter(m => m.latitude != null && m.longitude != null)
  const center: [number, number] = [18.486, -69.931] // Santo Domingo

  return (
    <div className="flex h-full">
      {/* Sidebar */}
      <div className="w-80 flex-shrink-0 bg-white border-r border-gray-100 flex flex-col">
        <div className="px-4 py-4 border-b border-gray-100 flex items-center justify-between">
          <div>
            <h1 className="font-bold text-gray-900">Monitor de campo</h1>
            <p className="text-xs text-gray-400">{mercaderistas.length} {ROLE_LABELS['Promoter']}s hoy</p>
          </div>
          <div className="flex items-center gap-2">
            <span className={clsx('flex items-center gap-1 text-xs', isConnected ? 'text-emerald-600' : 'text-gray-400')}>
              {isConnected ? <Wifi size={12} /> : <WifiOff size={12} />}
              {isConnected ? 'Live' : 'Offline'}
            </span>
            <button
              onClick={handleRefresh}
              className="p-1.5 rounded-lg hover:bg-gray-100 text-gray-500 transition"
              title="Actualizar"
            >
              <RefreshCw size={14} />
            </button>
          </div>
        </div>

        <div className="flex-1 overflow-y-auto divide-y divide-gray-50">
          {mercaderistas.map(m => {
            const cfg = STATUS_CONFIG[m.status]
            return (
              <div key={m.user.id} className="px-4 py-3 hover:bg-gray-50 transition">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="font-medium text-gray-900 text-sm truncate">{m.user.name}</p>
                    {m.pdvName && (
                      <p className="text-xs text-gray-500 truncate mt-0.5">{m.pdvName}</p>
                    )}
                    {timeAgo(m.lastEventAt) && (
                      <p className="text-xs text-gray-400 mt-0.5">{timeAgo(m.lastEventAt)}</p>
                    )}
                  </div>
                  <div className="flex flex-col items-end gap-1">
                    <span className={clsx('flex-shrink-0 text-xs px-2 py-1 rounded-full font-medium', cfg.color)}>
                      {cfg.label}
                    </span>
                    {m.checkInGeoWarning && <GeoWarningBadge distanceMeters={m.checkInDistanceMeters} />}
                  </div>
                </div>
              </div>
            )
          })}
          {mercaderistas.length === 0 && (
            <div className="px-4 py-8 text-center text-gray-400 text-sm">
              No hay {ROLE_LABELS['Promoter']}s programados hoy.
            </div>
          )}
        </div>
      </div>

      {/* Map */}
      <div className="flex-1">
        <MapContainer center={center} zoom={12} style={{ height: '100%', width: '100%' }}>
          <TileLayer
            url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
            attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
          />
          {mappable.map(m => {
            const cfg = STATUS_CONFIG[m.status]
            return (
              <Marker
                key={m.user.id}
                position={[m.latitude!, m.longitude!]}
                icon={makeMarker(cfg.markerColor)}
              >
                <Popup>
                  <div className="text-sm">
                    <p className="font-semibold">{m.user.name}</p>
                    {m.pdvName && <p className="text-gray-600">{m.pdvName}</p>}
                    <div className="flex items-center gap-1.5 mt-1 flex-wrap">
                      <span className={clsx('text-xs px-2 py-0.5 rounded-full font-medium', cfg.color)}>
                        {cfg.label}
                      </span>
                      {m.checkInGeoWarning && <GeoWarningBadge distanceMeters={m.checkInDistanceMeters} />}
                    </div>
                  </div>
                </Popup>
              </Marker>
            )
          })}
        </MapContainer>
      </div>
    </div>
  )
}
