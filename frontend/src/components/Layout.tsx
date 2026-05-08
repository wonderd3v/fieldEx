import { Link, useLocation, useNavigate } from 'react-router-dom'
import { clearAuth, getUser } from '../lib/auth'
import { ROLE_LABELS } from '../lib/api'
import {
  LayoutDashboard, Store, Users, Package, MapPin,
  Settings, Zap, LogOut, ChevronDown, Activity, Radio, BarChart2, CalendarClock,
  ListChecks, ClipboardCheck, CheckSquare, Shield,
} from 'lucide-react'
import { clsx } from 'clsx'
import { useState } from 'react'

const NAV = [
  { label: 'Dashboard', icon: LayoutDashboard, to: '/dashboard' },
  { label: 'Puntos de venta', icon: Store, to: '/pdvs' },
  { label: 'Equipo de campo', icon: Users, to: '/users' },
  { label: 'Productos', icon: Package, to: '/products' },
  { label: 'Visitas', icon: MapPin, to: '/visits' },
  { label: 'Itinerarios', icon: CalendarClock, to: '/itineraries', roles: ['Director', 'Supervisor'] },
  { label: 'Monitor de campo', icon: Radio, to: '/monitor', roles: ['Director', 'Supervisor'] },
  { label: 'Cobertura', icon: BarChart2, to: '/coverage', roles: ['Director', 'Supervisor'] },
  { label: 'Cola de revisión', icon: ListChecks, to: '/review-queue', roles: ['Director', 'Supervisor'] },
  { label: 'Catálogo de Tareas', icon: ClipboardCheck, to: '/task-catalog', roles: ['Director', 'Supervisor'] },
  { label: 'Tareas Ejecutadas', icon: CheckSquare, to: '/executed-tasks', roles: ['Director', 'Supervisor'] },
]

export default function Layout({ children }: { children: React.ReactNode }) {
  const location = useLocation()
  const navigate = useNavigate()
  const user = getUser()
  const [userMenuOpen, setUserMenuOpen] = useState(false)

  const logout = () => { clearAuth(); navigate('/login') }

  return (
    <div className="flex h-screen bg-gray-50 overflow-hidden">
      {/* Sidebar */}
      <aside className="w-64 bg-white border-r border-gray-100 flex flex-col flex-shrink-0">
        {/* Logo */}
        <div className="px-6 py-5 border-b border-gray-100">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 bg-indigo-600 rounded-xl flex items-center justify-center">
              <Zap className="w-5 h-5 text-white" />
            </div>
            <div>
              <span className="font-bold text-gray-900 text-lg">FieldEx</span>
              <div className="flex items-center gap-1">
                <Activity className="w-3 h-3 text-emerald-500" />
                <span className="text-xs text-emerald-600 font-medium">Live</span>
              </div>
            </div>
          </div>
        </div>

        {/* Tenant badge */}
        <div className="mx-4 mt-4 px-3 py-2 bg-indigo-50 rounded-xl">
          <p className="text-xs text-indigo-400 font-medium uppercase tracking-wide">Empresa</p>
          <p className="text-sm font-semibold text-indigo-700 truncate">{user?.tenantName ?? '—'}</p>
        </div>

        {/* Nav */}
        <nav className="flex-1 px-3 py-4 space-y-0.5 overflow-y-auto">
          {NAV.filter(item => !item.roles || item.roles.includes(user?.role ?? '')).map(({ label, icon: Icon, to }) => {
            const active = location.pathname === to || location.pathname.startsWith(to + '/')
            return (
              <Link
                key={to}
                to={to}
                className={clsx(
                  'flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium transition-all duration-150',
                  active
                    ? 'bg-indigo-600 text-white shadow-md shadow-indigo-200'
                    : 'text-gray-600 hover:bg-gray-100 hover:text-gray-900'
                )}
              >
                <Icon className="w-4.5 h-4.5 flex-shrink-0" size={18} />
                {label}
              </Link>
            )
          })}
        </nav>

        {/* Bottom */}
        <div className="p-3 border-t border-gray-100">
          <Link to="/settings" className="flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium text-gray-500 hover:bg-gray-100 hover:text-gray-900 transition">
            <Settings size={18} /> Configuración
          </Link>
          {user?.role === 'Director' && (
            <Link to="/admin/tenants" className="flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium text-indigo-500 hover:bg-indigo-50 hover:text-indigo-700 transition">
              <Shield size={18} /> Administración
            </Link>
          )}

          {/* User menu */}
          <div className="relative mt-1">
            <button
              onClick={() => setUserMenuOpen(!userMenuOpen)}
              className="w-full flex items-center gap-3 px-3 py-2.5 rounded-xl hover:bg-gray-100 transition"
            >
              <div className="w-7 h-7 bg-gradient-to-br from-indigo-400 to-purple-500 rounded-lg flex items-center justify-center text-white text-xs font-bold flex-shrink-0">
                {user?.name?.charAt(0).toUpperCase()}
              </div>
              <div className="flex-1 text-left min-w-0">
                <p className="text-sm font-medium text-gray-900 truncate">{user?.name}</p>
                <p className="text-xs text-gray-400 truncate">{user?.role ? ROLE_LABELS[user.role] ?? user.role : ''}</p>
              </div>
              <ChevronDown size={14} className="text-gray-400 flex-shrink-0" />
            </button>
            {userMenuOpen && (
              <div className="absolute bottom-full left-0 w-full mb-1 bg-white rounded-xl shadow-lg border border-gray-100 py-1 z-50">
                <button onClick={logout} className="w-full flex items-center gap-2 px-4 py-2 text-sm text-red-600 hover:bg-red-50">
                  <LogOut size={16} /> Cerrar sesión
                </button>
              </div>
            )}
          </div>
        </div>
      </aside>

      {/* Main content */}
      <main className="flex-1 overflow-y-auto">
        {children}
      </main>
    </div>
  )
}
