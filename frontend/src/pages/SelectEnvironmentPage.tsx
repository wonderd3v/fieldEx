import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { getTenants, switchTenant, type Tenant } from '../lib/api'
import { getUser, setAuth, clearAuth } from '../lib/auth'
import { Building2, Zap, LogOut, ChevronRight, Shield } from 'lucide-react'

export default function SelectEnvironmentPage() {
  const navigate = useNavigate()
  const user = getUser()
  const [tenants, setTenants] = useState<Tenant[]>([])
  const [loading, setLoading] = useState(true)
  const [switching, setSwitching] = useState<number | null>(null)

  useEffect(() => {
    getTenants().then(r => setTenants(r.data)).finally(() => setLoading(false))
  }, [])

  const selectTenant = async (tenant: Tenant) => {
    if (user?.role === 'Director') {
      setSwitching(tenant.id)
      try {
        const res = await switchTenant(tenant.id)
        setAuth(res.data.accessToken, {
          id: res.data.id,
          username: res.data.username,
          name: res.data.name,
          role: res.data.role,
          tenantId: res.data.tenantId,
          tenantName: res.data.tenantName,
        })
      } finally {
        setSwitching(null)
      }
    } else {
      setAuth(localStorage.getItem('token')!, { ...user!, tenantId: tenant.id, tenantName: tenant.name })
    }
    navigate('/dashboard')
  }

  const logout = () => { clearAuth(); navigate('/login') }

  const colors = ['bg-indigo-500', 'bg-violet-500', 'bg-sky-500', 'bg-emerald-500', 'bg-amber-500', 'bg-rose-500', 'bg-teal-500', 'bg-orange-500']

  return (
    <div className="min-h-screen bg-gray-50">
      <header className="bg-white border-b px-6 py-4 flex items-center justify-between">
        <div className="flex items-center gap-2">
          <div className="w-8 h-8 bg-indigo-600 rounded-lg flex items-center justify-center">
            <Zap className="w-5 h-5 text-white" />
          </div>
          <span className="font-bold text-gray-900">FieldEx</span>
        </div>
        <div className="flex items-center gap-3">
          <span className="text-sm text-gray-500">Hola, <strong>{user?.name}</strong></span>
          <button onClick={logout} className="flex items-center gap-1 text-sm text-gray-500 hover:text-gray-700 transition">
            <LogOut size={16} /> Salir
          </button>
        </div>
      </header>

      <main className="max-w-4xl mx-auto px-6 py-12">
        <div className="text-center mb-10">
          <h1 className="text-3xl font-bold text-gray-900 mb-2">Selecciona un ambiente</h1>
          <p className="text-gray-500">Elige la empresa o cuenta con la que deseas trabajar</p>
        </div>

        {user?.role === 'Director' && (
          <div className="mb-8 flex justify-center">
            <button
              onClick={() => navigate('/admin/tenants')}
              className="flex items-center gap-2.5 px-5 py-3 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl text-sm font-semibold transition shadow-lg shadow-indigo-200"
            >
              <Shield size={16} /> Panel de Administración
            </button>
          </div>
        )}

        {loading ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {[...Array(4)].map((_, i) => (
              <div key={i} className="h-24 bg-gray-200 rounded-2xl animate-pulse" />
            ))}
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {tenants.map((tenant, i) => (
              <button
                key={tenant.id}
                onClick={() => selectTenant(tenant)}
                disabled={switching !== null}
                className="group flex items-center gap-4 p-5 bg-white rounded-2xl border border-gray-200 hover:border-indigo-300 hover:shadow-md hover:shadow-indigo-50 transition-all duration-200 text-left disabled:opacity-60 disabled:cursor-wait"
              >
                <div className={`w-12 h-12 ${colors[i % colors.length]} rounded-xl flex items-center justify-center flex-shrink-0`}>
                  <Building2 className="w-6 h-6 text-white" />
                </div>
                <div className="flex-1 min-w-0">
                  <p className="font-semibold text-gray-900 truncate">{tenant.name}</p>
                  <p className="text-sm text-gray-400">{tenant.slug}</p>
                </div>
                {switching === tenant.id
                  ? <div className="w-5 h-5 border-2 border-indigo-400 border-t-transparent rounded-full animate-spin" />
                  : <ChevronRight className="w-5 h-5 text-gray-300 group-hover:text-indigo-400 transition" />
                }
              </button>
            ))}
          </div>
        )}
      </main>
    </div>
  )
}
