import axios from 'axios'

export const api = axios.create({ baseURL: '/api/fieldex' })

export const ROLE_LABELS: Record<string, string> = {
  Director: 'Director',
  Supervisor: 'Supervisor',
  Promoter: 'Mercaderista',
}

api.interceptors.request.use(config => {
  const token = localStorage.getItem('token')
  if (token) config.headers.Authorization = `Bearer ${token}`
  return config
})

api.interceptors.response.use(
  r => r,
  err => {
    if (err.response?.status === 401) {
      localStorage.removeItem('token')
      localStorage.removeItem('user')
      window.location.href = '/login'
    }
    return Promise.reject(err)
  }
)

// Auth
export const login = (username: string, password: string) =>
  api.post<{ accessToken: string; username: string; name: string; role: string }>('/auth/login', { username, password })

export const getTenants = () =>
  api.get<Tenant[]>('/auth/tenants')

// Dashboard
export const getDashboard = () =>
  api.get<DashboardStats>('/dashboard')

// PDVs
export const getPdvs = () => api.get<Pdv[]>('/pdvs')
export const getPdv = (id: number) => api.get<Pdv>(`/pdvs/${id}`)
export const createPdv = (data: Partial<Pdv>) => api.post<Pdv>('/pdvs', data)
export const updatePdv = (id: number, data: Partial<Pdv>) => api.put(`/pdvs/${id}`, data)
export const deletePdv = (id: number) => api.delete(`/pdvs/${id}`)

// Users
export const getUsers = () => api.get<FieldUser[]>('/users')
export const createUser = (data: Partial<FieldUser> & { password: string }) => api.post<FieldUser>('/users', data)

// Products
export interface CreateProductPayload {
  name: string
  code: string
  barcode?: string
  category?: string
  brand?: string
  suggestedPrice?: number
}
export const getProducts = () => api.get<Product[]>('/products')
export const createProduct = (data: CreateProductPayload) => api.post<Product>('/products', data)
export const updateProduct = (id: number, data: CreateProductPayload) => api.put<Product>(`/products/${id}`, data)
export const toggleProductActive = (id: number) => api.patch(`/products/${id}/toggle-active`)

// Visits
export interface CreateVisitRequest { userId: number; pointOfSaleId: number; plannedDate: string }
export const getVisits = (date?: string) => api.get<Visit[]>('/visits', { params: { date } })
export const createVisit = (data: CreateVisitRequest & { surveyId?: number }) =>
  api.post<Visit>('/visits', data)
export const updateVisit = (id: number, data: CreateVisitRequest) =>
  api.put<Visit>(`/visits/${id}`, data)
export const cancelVisit = (id: number) => api.delete(`/visits/${id}`)
export const checkIn = (id: number, lat: number, lng: number) =>
  api.post(`/visits/${id}/checkin`, { latitude: lat, longitude: lng })
export const checkOut = (id: number, data: { latitude: number; longitude: number; notes?: string; perfectStoreScore?: number }) =>
  api.post(`/visits/${id}/checkout`, data)

// Surveys
export const getSurveys = () => api.get<Survey[]>('/surveys')

// Goals
export const getGoals = () => api.get<Goal[]>('/goals')
export const createGoal = (data: CreateGoalPayload) => api.post<Goal>('/goals', data)
export const updateGoal = (id: number, data: Partial<Goal>) => api.put<Goal>(`/goals/${id}`, data)
export const deleteGoal = (id: number) => api.delete(`/goals/${id}`)

// Types
export interface Tenant { id: number; name: string; slug: string; logoUrl?: string }
export interface DashboardStats {
  totalPdvs: number; visitsToday: number; visitsCompleted: number; visitsPending: number
  visitsInProgress: number; visitsMissed: number; fieldTeamTotal: number; fieldTeamOnline: number
  fieldTeamOffline: number; visitCompletionRate: number; avgPerfectStoreScore: number
  weeklyTrend: { day: string; completed: number; missed: number; pending: number }[]
  goals: { name: string; target: number; current: number; progress: number; type: string }[]
}
export interface Pdv {
  id: number; name: string; code: string; address: string; city?: string; channel?: string
  profile?: string; latitude?: number; longitude?: number; status: string
  assignedUserId?: number; assignedUserName?: string; lastVisitAt?: string; lastScore?: number
}
export interface FieldUser {
  id: number; name: string; email: string; username: string; role: string; status: string
  phone?: string; isOnline: boolean; supervisorId?: number; supervisorName?: string
  lastLoginAt?: string; todayVisits: number; todayCompleted: number
}
export interface Product {
  id: number; name: string; code: string; barcode?: string; category?: string
  brand?: string; suggestedPrice?: number; isActive: boolean; imageUrl?: string
}
export interface Visit {
  id: number; userId: number; userName: string; pointOfSaleId: number; pdvName: string
  pdvAddress: string; plannedDate: string; status: string; checkInAt?: string
  checkOutAt?: string; score?: number; notes?: string
}
export interface Goal {
  id: number; name: string; type: string; period: string
  targetValue: number; currentValue: number; progressPercent: number
  assignedUserName?: string; startDate: string; endDate: string; isActive: boolean
}
export interface CreateGoalPayload {
  name: string; type: string; period: string; targetValue: number
  userId?: number; startDate: string; endDate: string
}
export interface Survey {
  id: number; name: string; description?: string; isActive: boolean; requiresPhoto: boolean
  questions: { id: number; text: string; type: string; isRequired: boolean; order: number }[]
}

// Itineraries
export const DAY_MASK = { Mon: 1, Tue: 2, Wed: 4, Thu: 8, Fri: 16, Sat: 32, Sun: 64 } as const
export const DAY_LABELS_ES = ['Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb', 'Dom'] as const
export const DAY_MASK_VALUES = [1, 2, 4, 8, 16, 32, 64] as const

export interface Itinerary {
  id: number; userId: number; userName: string
  pointOfSaleId: number; pdvName: string
  surveyId?: number; surveyName?: string
  name: string; daysOfWeekMask: number
  timeOfDay?: string; startDate: string; endDate?: string
  isActive: boolean; upcoming: string[]
}

export interface CreateItineraryPayload {
  userId: number; pointOfSaleId: number; surveyId?: number
  name: string; daysOfWeekMask: number; timeOfDay?: string
  startDate: string; endDate?: string
}

export const getItineraries = () => api.get<Itinerary[]>('/itineraries')
export const getItinerary = (id: number) => api.get<Itinerary>(`/itineraries/${id}`)
export const createItinerary = (data: CreateItineraryPayload) => api.post<Itinerary>('/itineraries', data)
export const updateItinerary = (id: number, data: CreateItineraryPayload) => api.put<Itinerary>(`/itineraries/${id}`, data)
export const deactivateItinerary = (id: number) => api.delete(`/itineraries/${id}`)
export const reactivateItinerary = (id: number) =>
  api.post<Itinerary>(`/itineraries/${id}/reactivate`)
export const previewItinerary = (data: { daysOfWeekMask: number; startDate: string; endDate?: string }) =>
  api.post<string[]>('/itineraries/preview', data)

// Coverage
export const getCoverage = () => api.get<CoverageRecord[]>('/coverage')

export interface CoverageRecord {
  pdvId: number
  pdvName: string
  pdvCode: string
  channel: string
  city: string
  assignedUserName: string | null
  lastVisitDate: string | null
  daysSinceVisit: number | null
  lastScore: number | null
}
