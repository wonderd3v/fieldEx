import { useQuery } from '@tanstack/react-query'
import { getPdvs, type Pdv } from '../lib/api'
import { useState } from 'react'
import { Search, Plus, MapPin, Star, User, CheckCircle, XCircle, Clock, List, Map } from 'lucide-react'
import { clsx } from 'clsx'
import { MapContainer, TileLayer, Marker, Popup, useMap } from 'react-leaflet'
import L from 'leaflet'

// Fix default marker icons (webpack/vite asset issue with Leaflet)
delete (L.Icon.Default.prototype as unknown as Record<string, unknown>)._getIconUrl
L.Icon.Default.mergeOptions({
  iconRetinaUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon-2x.png',
  iconUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon.png',
  shadowUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-shadow.png',
})

const STATUS_CONFIG = {
  Active: { label: 'Activo', color: 'emerald', icon: CheckCircle },
  Inactive: { label: 'Inactivo', color: 'red', icon: XCircle },
  Pending: { label: 'Pendiente', color: 'amber', icon: Clock },
}

const CHANNEL_COLORS: Record<string, string> = {
  Supermarket: 'bg-indigo-100 text-indigo-700',
  Pharmacy: 'bg-emerald-100 text-emerald-700',
  Minimarket: 'bg-sky-100 text-sky-700',
  Traditional: 'bg-amber-100 text-amber-700',
  Default: 'bg-gray-100 text-gray-600',
}

const STATUS_MARKER_COLOR: Record<string, string> = {
  Active: '#10b981',
  Inactive: '#ef4444',
  Pending: '#f59e0b',
}

function makeIcon(color: string) {
  return L.divIcon({
    className: '',
    html: `<div style="
      width:14px;height:14px;border-radius:50%;
      background:${color};border:2.5px solid white;
      box-shadow:0 1px 4px rgba(0,0,0,0.3)
    "></div>`,
    iconSize: [14, 14],
    iconAnchor: [7, 7],
  })
}

/** Fly to the selected PDV on the map */
function FlyTo({ pdv }: { pdv: Pdv | null }) {
  const map = useMap()
  if (pdv?.latitude && pdv?.longitude) {
    map.flyTo([pdv.latitude, pdv.longitude], 16, { animate: true, duration: 0.8 })
  }
  return null
}

export default function PdvsPage() {
  const { data = [], isLoading } = useQuery({ queryKey: ['pdvs'], queryFn: () => getPdvs().then(r => r.data) })
  const [search, setSearch] = useState('')
  const [channelFilter, setChannelFilter] = useState('')
  const [selected, setSelected] = useState<Pdv | null>(null)
  const [view, setView] = useState<'list' | 'map'>('list')

  const channels = [...new Set(data.map(p => p.channel).filter(Boolean))] as string[]

  const filtered = data.filter(p => {
    const q = search.toLowerCase()
    return (
      (!q || p.name.toLowerCase().includes(q) || p.code.toLowerCase().includes(q) || p.city?.toLowerCase().includes(q)) &&
      (!channelFilter || p.channel === channelFilter)
    )
  })

  const mappable = filtered.filter(p => p.latitude && p.longitude)

  // Default center: Santo Domingo
  const defaultCenter: [number, number] = [18.4861, -69.9312]

  return (
    <div className="flex h-full">
      {/* Left column: controls + list/map */}
      <div className="flex-1 flex flex-col overflow-hidden">
        {/* Header */}
        <div className="p-6 pb-4 border-b bg-white">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h1 className="text-2xl font-bold text-gray-900">Puntos de Venta</h1>
              <p className="text-gray-500 text-sm">{data.length} PDVs registrados</p>
            </div>
            <div className="flex items-center gap-2">
              {/* View toggle */}
              <div className="flex bg-gray-100 rounded-xl p-1">
                <button
                  onClick={() => setView('list')}
                  className={clsx('flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-sm font-medium transition', view === 'list' ? 'bg-white text-gray-900 shadow-sm' : 'text-gray-500 hover:text-gray-700')}
                >
                  <List size={15} /> Lista
                </button>
                <button
                  onClick={() => setView('map')}
                  className={clsx('flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-sm font-medium transition', view === 'map' ? 'bg-white text-gray-900 shadow-sm' : 'text-gray-500 hover:text-gray-700')}
                >
                  <Map size={15} /> Mapa
                </button>
              </div>
              <button className="flex items-center gap-2 px-4 py-2.5 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl text-sm font-semibold transition shadow-lg shadow-indigo-200">
                <Plus size={16} /> Nuevo PDV
              </button>
            </div>
          </div>
          <div className="flex gap-3">
            <div className="relative flex-1">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" size={16} />
              <input
                type="text" placeholder="Buscar por nombre, código o ciudad..."
                value={search} onChange={e => setSearch(e.target.value)}
                className="w-full pl-9 pr-4 py-2.5 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500 bg-white"
              />
            </div>
            <select
              value={channelFilter} onChange={e => setChannelFilter(e.target.value)}
              className="px-3 py-2.5 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500 bg-white text-gray-700"
            >
              <option value="">Todos los canales</option>
              {channels.map(c => <option key={c} value={c}>{c}</option>)}
            </select>
          </div>
        </div>

        {/* List view */}
        {view === 'list' && (
          <div className="flex-1 overflow-y-auto p-4">
            {isLoading ? (
              <div className="space-y-3">
                {[...Array(5)].map((_, i) => <div key={i} className="h-20 bg-gray-100 rounded-xl animate-pulse" />)}
              </div>
            ) : (
              <div className="space-y-2">
                {filtered.map(pdv => {
                  const sc = STATUS_CONFIG[pdv.status as keyof typeof STATUS_CONFIG] ?? STATUS_CONFIG.Pending
                  const channelClass = CHANNEL_COLORS[pdv.channel ?? ''] ?? CHANNEL_COLORS.Default
                  const isSelected = selected?.id === pdv.id
                  return (
                    <button
                      key={pdv.id}
                      onClick={() => setSelected(isSelected ? null : pdv)}
                      className={clsx(
                        'w-full text-left p-4 bg-white rounded-xl border transition-all duration-150',
                        isSelected ? 'border-indigo-300 shadow-md shadow-indigo-50' : 'border-gray-100 hover:border-gray-200 hover:shadow-sm'
                      )}
                    >
                      <div className="flex items-start justify-between gap-3">
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center gap-2 flex-wrap">
                            <span className="font-semibold text-gray-900 truncate">{pdv.name}</span>
                            <span className="text-xs text-gray-400">#{pdv.code}</span>
                            {pdv.channel && (
                              <span className={clsx('text-xs px-2 py-0.5 rounded-full font-medium', channelClass)}>{pdv.channel}</span>
                            )}
                            {pdv.profile && (
                              <span className="text-xs px-2 py-0.5 bg-gray-100 text-gray-600 rounded-full">Perfil {pdv.profile}</span>
                            )}
                          </div>
                          <div className="flex items-center gap-1 mt-1">
                            <MapPin size={12} className="text-gray-400" />
                            <span className="text-sm text-gray-500 truncate">{pdv.address}{pdv.city ? `, ${pdv.city}` : ''}</span>
                          </div>
                          {pdv.assignedUserName && (
                            <div className="flex items-center gap-1 mt-1">
                              <User size={12} className="text-gray-400" />
                              <span className="text-xs text-gray-400">{pdv.assignedUserName}</span>
                            </div>
                          )}
                        </div>
                        <div className="flex flex-col items-end gap-2 flex-shrink-0">
                          <span className={clsx('text-xs px-2 py-1 rounded-full font-medium', `bg-${sc.color}-100 text-${sc.color}-700`)}>
                            {sc.label}
                          </span>
                          {pdv.lastScore != null && (
                            <div className="flex items-center gap-1">
                              <Star size={12} className="text-amber-400 fill-amber-400" />
                              <span className="text-xs font-semibold text-gray-700">{pdv.lastScore}%</span>
                            </div>
                          )}
                        </div>
                      </div>
                    </button>
                  )
                })}
                {filtered.length === 0 && (
                  <div className="text-center py-12 text-gray-400">
                    <StoreIcon size={40} className="mx-auto mb-3 opacity-30" />
                    <p>No se encontraron PDVs</p>
                  </div>
                )}
              </div>
            )}
          </div>
        )}

        {/* Map view */}
        {view === 'map' && (
          <div className="flex-1 relative">
            {isLoading ? (
              <div className="h-full bg-gray-100 animate-pulse" />
            ) : (
              <MapContainer
                center={defaultCenter}
                zoom={12}
                style={{ height: '100%', width: '100%' }}
                className="z-0"
              >
                <TileLayer
                  attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
                  url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
                />
                <FlyTo pdv={selected} />
                {mappable.map(pdv => {
                  const color = STATUS_MARKER_COLOR[pdv.status] ?? STATUS_MARKER_COLOR.Pending
                  return (
                    <Marker
                      key={pdv.id}
                      position={[pdv.latitude!, pdv.longitude!]}
                      icon={makeIcon(selected?.id === pdv.id ? '#6366f1' : color)}
                      eventHandlers={{ click: () => setSelected(pdv) }}
                    >
                      <Popup>
                        <div className="text-sm">
                          <p className="font-semibold">{pdv.name}</p>
                          <p className="text-gray-500 text-xs">{pdv.address}</p>
                          {pdv.assignedUserName && <p className="text-xs text-indigo-600 mt-1">{pdv.assignedUserName}</p>}
                          {pdv.lastScore != null && <p className="text-xs font-semibold mt-1">Score: {pdv.lastScore}%</p>}
                        </div>
                      </Popup>
                    </Marker>
                  )
                })}
              </MapContainer>
            )}
            {/* PDV count badge on map */}
            <div className="absolute top-3 left-3 z-[1000] bg-white/90 backdrop-blur-sm rounded-xl px-3 py-2 shadow-lg text-sm font-medium text-gray-700 pointer-events-none">
              {mappable.length} PDVs en mapa
            </div>
          </div>
        )}
      </div>

      {/* Detail panel — shown in both views */}
      {selected && (
        <div className="w-80 border-l bg-white p-6 overflow-y-auto flex-shrink-0">
          <h2 className="font-bold text-gray-900 text-lg mb-1">{selected.name}</h2>
          <p className="text-sm text-gray-500 mb-4">#{selected.code}</p>

          <div className="space-y-4">
            <InfoRow label="Canal" value={selected.channel ?? '—'} />
            <InfoRow label="Perfil" value={selected.profile ?? '—'} />
            <InfoRow label="Ciudad" value={selected.city ?? '—'} />
            <InfoRow label="Dirección" value={selected.address} />
            <InfoRow label="Promotor" value={selected.assignedUserName ?? 'Sin asignar'} />
            <InfoRow label="Última visita" value={selected.lastVisitAt ? new Date(selected.lastVisitAt).toLocaleDateString('es-DO', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' }) : 'Nunca'} />
            {selected.lastScore != null && <InfoRow label="Score Tienda Perfecta" value={`${selected.lastScore}%`} />}
            {selected.latitude && selected.longitude && (
              <div>
                <p className="text-xs font-medium text-gray-400 uppercase tracking-wide">Coordenadas</p>
                <p className="text-sm text-gray-900 mt-0.5">{selected.latitude.toFixed(5)}, {selected.longitude.toFixed(5)}</p>
                {view === 'list' && (
                  <button
                    onClick={() => setView('map')}
                    className="mt-2 flex items-center gap-1.5 text-xs text-indigo-600 hover:text-indigo-800 font-medium"
                  >
                    <Map size={13} /> Ver en mapa
                  </button>
                )}
              </div>
            )}
          </div>

          <button className="mt-6 w-full py-2.5 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl text-sm font-semibold transition">
            Ver historial de visitas
          </button>
          <button onClick={() => setSelected(null)} className="mt-2 w-full py-2.5 bg-gray-100 hover:bg-gray-200 text-gray-700 rounded-xl text-sm font-medium transition">
            Cerrar
          </button>
        </div>
      )}
    </div>
  )
}

function InfoRow({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <p className="text-xs font-medium text-gray-400 uppercase tracking-wide">{label}</p>
      <p className="text-sm text-gray-900 mt-0.5">{value}</p>
    </div>
  )
}

function StoreIcon({ size, className }: { size: number; className?: string }) {
  return <svg xmlns="http://www.w3.org/2000/svg" width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" className={className}><path d="m2 7 4.41-4.41A2 2 0 0 1 7.83 2h8.34a2 2 0 0 1 1.42.59L22 7"/><path d="M4 12v8a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-8"/><path d="M15 22v-4a2 2 0 0 0-2-2h-2a2 2 0 0 0-2 2v4"/><path d="M2 7h20"/><path d="M22 7v3a2 2 0 0 1-2 2a2.7 2.7 0 0 1-1.59-.63.7.7 0 0 0-.82 0A2.7 2.7 0 0 1 16 12a2.7 2.7 0 0 1-1.59-.63.7.7 0 0 0-.82 0A2.7 2.7 0 0 1 12 12a2.7 2.7 0 0 1-1.59-.63.7.7 0 0 0-.82 0A2.7 2.7 0 0 1 8 12a2.7 2.7 0 0 1-1.59-.63.7.7 0 0 0-.82 0A2.7 2.7 0 0 1 4 12a2 2 0 0 1-2-2V7"/></svg>
}
