import { Link, useLocation, useNavigate } from 'react-router-dom'
import { clearAuth, getUser } from '../lib/auth'
import { ROLE_LABELS } from '../lib/api'
import {
  LayoutDashboard, Store, Users, Package, MapPin,
  Settings, Zap, LogOut, Activity, Radio, BarChart2, CalendarClock,
  ListChecks, ClipboardCheck, CheckSquare, Shield,
} from 'lucide-react'
import { clsx } from 'clsx'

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

  const logout = () => { clearAuth(); navigate('/login') }

  const initials = user?.name
    ?.split(' ')
    .map(n => n[0])
    .slice(0, 2)
    .join('')
    .toUpperCase() ?? '?'

  return (
    <div className="flex h-screen bg-gray-50 overflow-hidden">
      {/* Sidebar */}
      <aside className="w-64 bg-slate-900 flex flex-col flex-shrink-0">
        {/* Logo */}
        <div className="px-5 py-5 border-b border-slate-800">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 bg-indigo-600 rounded-xl flex items-center justify-center shadow-lg shadow-indigo-900/50">
              <Zap className="w-5 h-5 text-white" />
            </div>
            <div>
              <span className="font-bold text-white text-lg tracking-tight">FieldEx</span>
              <div className="flex items-center gap-1">
                <Activity className="w-3 h-3 text-emerald-400" />
                <span className="text-xs text-emerald-400 font-medium">Live</span>
              </div>
            </div>
          </div>
        </div>

        {/* Tenant badge */}
        <div className="mx-4 mt-4 px-3 py-2 bg-slate-800 rounded-xl border border-slate-700/60">
          <p className="text-xs text-slate-500 font-medium uppercase tracking-wide">Empresa</p>
          <p className="text-sm font-semibold text-slate-200 truncate">{user?.tenantName ?? '—'}</p>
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
                    ? 'bg-indigo-500 text-white shadow-md shadow-indigo-900/40'
                    : 'text-slate-400 hover:bg-slate-800 hover:text-white'
                )}
              >
                <Icon className="flex-shrink-0" size={18} />
                {label}
              </Link>
            )
          })}
        </nav>

        {/* Bottom */}
        <div className="p-3 border-t border-slate-800">
          <Link
            to="/settings"
            className="flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium text-slate-400 hover:bg-slate-800 hover:text-white transition"
          >
            <Settings size={18} /> Configuración
          </Link>
          {user?.role === 'Director' && (
            <Link
              to="/admin/tenants"
              className="flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium text-indigo-400 hover:bg-slate-800 hover:text-indigo-300 transition"
            >
              <Shield size={18} /> Administración
            </Link>
          )}

          {/* User section */}
          <div className="mt-2 pt-2 border-t border-slate-800">
            <div className="flex items-center gap-3 px-3 py-2.5">
              <div className="w-8 h-8 bg-gradient-to-br from-indigo-400 to-purple-500 rounded-lg flex items-center justify-center text-white text-xs font-bold flex-shrink-0 shadow-md">
                {initials}
              </div>
              <div className="flex-1 min-w-0">
                <p className="text-sm font-semibold text-white truncate">{user?.name}</p>
                <span className="inline-block text-xs bg-slate-700 text-slate-300 rounded-md px-1.5 py-0.5 font-medium leading-tight mt-0.5">
                  {user?.role ? ROLE_LABELS[user.role] ?? user.role : ''}
                </span>
              </div>
            </div>
            <button
              onClick={logout}
              className="w-full flex items-center gap-3 px-3 py-2 rounded-xl text-sm font-medium text-slate-500 hover:bg-rose-950/60 hover:text-rose-400 transition"
            >
              <LogOut size={16} /> Cerrar sesión
            </button>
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
