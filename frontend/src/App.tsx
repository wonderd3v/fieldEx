import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { isAuthenticated, hasSelectedTenant } from './lib/auth'
import Layout from './components/Layout'
import LoginPage from './pages/LoginPage'
import SelectEnvironmentPage from './pages/SelectEnvironmentPage'
import DashboardPage from './pages/DashboardPage'
import PdvsPage from './pages/PdvsPage'
import UsersPage from './pages/UsersPage'
import ProductsPage from './pages/ProductsPage'
import VisitsPage from './pages/VisitsPage'
import CoveragePage from './pages/CoveragePage'
import MonitorPage from './pages/MonitorPage'
import ItinerariesPage from './pages/ItinerariesPage'
import ReviewQueuePage from './pages/ReviewQueuePage'
import TenantsPage from './pages/TenantsPage'
import AdminLayout from './components/AdminLayout'
import TaskCatalogPage from './pages/TaskCatalogPage'
import ExecutedTasksPage from './pages/ExecutedTasksPage'

const qc = new QueryClient({ defaultOptions: { queries: { staleTime: 30000, retry: 1 } } })

function RequireAuth({ children }: { children: React.ReactNode }) {
  if (!isAuthenticated()) return <Navigate to="/login" replace />
  return <>{children}</>
}

function RequireTenant({ children }: { children: React.ReactNode }) {
  if (!isAuthenticated()) return <Navigate to="/login" replace />
  if (!hasSelectedTenant()) return <Navigate to="/select-environment" replace />
  return <>{children}</>
}

function RequireAdmin({ children }: { children: React.ReactNode }) {
  if (!isAuthenticated()) return <Navigate to="/login" replace />
  const user = JSON.parse(localStorage.getItem('user') || '{}')
  if (user.role !== 'Director') return <Navigate to="/select-environment" replace />
  return <>{children}</>
}

function Placeholder({ title }: { title: string }) {
  return (
    <div className="p-6">
      <h1 className="text-2xl font-bold text-gray-900">{title}</h1>
      <p className="text-gray-500 mt-2">Módulo disponible próximamente</p>
    </div>
  )
}

function AppRoutes() {
  return (
    <Routes>
      <Route path="/login" element={<LoginPage />} />
      <Route path="/select-environment" element={<RequireAuth><SelectEnvironmentPage /></RequireAuth>} />
      <Route path="/dashboard" element={<RequireTenant><Layout><DashboardPage /></Layout></RequireTenant>} />
      <Route path="/pdvs" element={<RequireTenant><Layout><PdvsPage /></Layout></RequireTenant>} />
      <Route path="/users" element={<RequireTenant><Layout><UsersPage /></Layout></RequireTenant>} />
      <Route path="/products" element={<RequireTenant><Layout><ProductsPage /></Layout></RequireTenant>} />
      <Route path="/visits" element={<RequireTenant><Layout><VisitsPage /></Layout></RequireTenant>} />
      <Route path="/itineraries" element={<RequireTenant><Layout><ItinerariesPage /></Layout></RequireTenant>} />
      <Route path="/monitor" element={<RequireTenant><Layout><MonitorPage /></Layout></RequireTenant>} />
      <Route path="/coverage" element={<RequireTenant><Layout><CoveragePage /></Layout></RequireTenant>} />
      <Route path="/review-queue" element={<RequireTenant><Layout><ReviewQueuePage /></Layout></RequireTenant>} />
      <Route path="/admin/tenants" element={<RequireAdmin><AdminLayout><TenantsPage /></AdminLayout></RequireAdmin>} />
      <Route path="/admin" element={<Navigate to="/admin/tenants" replace />} />
      <Route path="/task-catalog" element={<RequireTenant><Layout><TaskCatalogPage /></Layout></RequireTenant>} />
      <Route path="/executed-tasks" element={<RequireTenant><Layout><ExecutedTasksPage /></Layout></RequireTenant>} />
      <Route path="/settings" element={<RequireTenant><Layout><Placeholder title="Configuración" /></Layout></RequireTenant>} />
      <Route path="/" element={
        <Navigate to={isAuthenticated() && hasSelectedTenant() ? '/dashboard' : isAuthenticated() ? '/select-environment' : '/login'} replace />
      } />
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  )
}

export default function App() {
  return (
    <QueryClientProvider client={qc}>
      <BrowserRouter>
        <AppRoutes />
      </BrowserRouter>
    </QueryClientProvider>
  )
}
