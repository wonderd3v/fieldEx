import { useNavigate } from 'react-router-dom'
import { Zap, LogOut, ChevronLeft, Settings2 } from 'lucide-react'
import { clearAuth, getUser } from '../lib/auth'

export default function AdminLayout({ children }: { children: React.ReactNode }) {
  const navigate = useNavigate()
  const user = getUser()
  const logout = () => { clearAuth(); navigate('/login') }

  return (
    <div className="min-h-screen bg-gray-50">
      <header className="bg-white border-b border-gray-200 px-6 py-4 flex items-center justify-between">
        <div className="flex items-center gap-4">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 bg-indigo-600 rounded-lg flex items-center justify-center">
              <Zap className="w-4 h-4 text-white" />
            </div>
            <span className="font-bold text-gray-900">FieldEx</span>
          </div>
          <div className="h-5 w-px bg-gray-200" />
          <div className="flex items-center gap-1.5 text-sm font-medium text-indigo-600 bg-indigo-50 px-2.5 py-1 rounded-lg">
            <Settings2 size={14} />
            Panel de Administración
          </div>
        </div>
        <div className="flex items-center gap-3">
          <button
            onClick={() => navigate('/select-environment')}
            className="flex items-center gap-1.5 text-sm text-gray-500 hover:text-gray-700 transition px-3 py-1.5 rounded-lg hover:bg-gray-100"
          >
            <ChevronLeft size={15} /> Volver
          </button>
          <span className="text-sm text-gray-300">|</span>
          <span className="text-sm text-gray-500">{user?.name}</span>
          <button onClick={logout} className="flex items-center gap-1 text-sm text-gray-400 hover:text-red-500 transition ml-1">
            <LogOut size={15} />
          </button>
        </div>
      </header>
      <main className="max-w-6xl mx-auto px-6 py-8">
        {children}
      </main>
    </div>
  )
}
