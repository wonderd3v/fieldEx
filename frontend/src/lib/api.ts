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
  api.post<{ accessToken: string; id: number; username: string; name: string; role: string }>('/auth/login', { username, password })

export const getTenants = () =>
  api.get<Tenant[]>('/auth/tenants')

// Tenant management (Director only)
export const listTenants = () => api.get<TenantManagement[]>('/tenants')
export const createTenant = (data: { name: string; slug: string }) => api.post<TenantManagement>('/tenants', data)
export const updateTenant = (id: number, data: { name: string; slug: string; maxCheckInDistanceMeters: number }) =>
  api.put(`/tenants/${id}`, data)
export const deleteTenant = (id: number) => api.delete(`/tenants/${id}`)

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
export interface CreateVisitRequest { userId: number; pointOfSaleId: number; plannedDate: string; taskTemplateIds?: number[] }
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
export const getPendingReviewVisits = () => api.get<PendingReviewVisit[]>('/visits/pending-review')

// Surveys
export const getSurveys = () => api.get<Survey[]>('/surveys')

// Goals
export const getGoals = () => api.get<Goal[]>('/goals')
export const createGoal = (data: CreateGoalPayload) => api.post<Goal>('/goals', data)
export const updateGoal = (id: number, data: Partial<Goal>) => api.put<Goal>(`/goals/${id}`, data)
export const deleteGoal = (id: number) => api.delete(`/goals/${id}`)

// Types
export interface Tenant { id: number; name: string; slug: string; logoUrl?: string }
export interface TenantManagement {
  id: number; name: string; slug: string; logoUrl?: string
  isActive: boolean; createdAt: string; maxCheckInDistanceMeters: number
}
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
  lastVisitAt?: string; lastScore?: number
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
  checkOutAt?: string; score?: number; notes?: string; itineraryId?: number
  checkInGeoWarning?: boolean; checkInDistanceMeters?: number
}
export interface PendingReviewVisit {
  id: number; userId: number; userName: string; pointOfSaleId: number; pdvName: string
  plannedDate: string; visitStatus: string; tasksAwaitingReview: number; tasksTotal: number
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

// Tasks
export type VisitTaskType = 'Photo' | 'Checklist' | 'Numeric' | 'Text'
export type VisitTaskStatus = 'Pending' | 'Completed' | 'Approved' | 'Rejected'

export interface ItineraryTask {
  id: number
  itineraryId: number
  order: number
  type: VisitTaskType
  title: string
  description: string | null
  isRequired: boolean
  minPhotos: number | null
  numericUnit: string | null
}

export interface TaskPhoto {
  id: number
  visitTaskId: number
  url: string
  uploadedAt: string
  uploadedById: number
}

export interface VisitTask extends Omit<ItineraryTask, 'itineraryId'> {
  visitId: number
  sourceTaskId: number | null
  isSystemTask: boolean
  status: VisitTaskStatus
  completedNumericValue: number | null
  completedTextValue: string | null
  completedBool: boolean | null
  completedAt: string | null
  reviewedById: number | null
  reviewedAt: string | null
  reviewComment: string | null
  photos: TaskPhoto[]
}

export interface CreateItineraryTaskPayload {
  order: number
  type: VisitTaskType
  title: string
  description?: string | null
  isRequired: boolean
  minPhotos?: number | null
  numericUnit?: string | null
}

export interface CompleteVisitTaskPayload {
  numericValue?: number | null
  textValue?: string | null
  completedBool?: boolean | null
}

// ── Itinerary task templates ──────────────────────────────────────────────────
export const listItineraryTasks = (itineraryId: number) =>
  api.get<ItineraryTask[]>(`/itineraries/${itineraryId}/tasks`)

export const createItineraryTask = (itineraryId: number, data: CreateItineraryTaskPayload) =>
  api.post<ItineraryTask>(`/itineraries/${itineraryId}/tasks`, data)

export const updateItineraryTask = (taskId: number, data: CreateItineraryTaskPayload) =>
  api.put<ItineraryTask>(`/itinerary-tasks/${taskId}`, data)

export const deleteItineraryTask = (taskId: number) =>
  api.delete(`/itinerary-tasks/${taskId}`)

export const reorderItineraryTasks = (itineraryId: number, items: { id: number; order: number }[]) =>
  api.put(`/itineraries/${itineraryId}/tasks/reorder`, items)

// ── Visit task operations ─────────────────────────────────────────────────────
export const listVisitTasks = (visitId: number) =>
  api.get<VisitTask[]>(`/visits/${visitId}/tasks`)

export const completeVisitTask = ({ taskId, data }: { taskId: number; data: CompleteVisitTaskPayload }) =>
  api.post<VisitTask>(`/visit-tasks/${taskId}/complete`, data)

export const approveVisitTask = (taskId: number, comment?: string) =>
  api.post<VisitTask>(`/visit-tasks/${taskId}/approve`, { comment })

export const rejectVisitTask = (taskId: number, comment: string) =>
  api.post<VisitTask>(`/visit-tasks/${taskId}/reject`, { comment })

export const uploadTaskPhoto = (taskId: number, file: File) => {
  const form = new FormData()
  form.append('file', file)
  return api.post<TaskPhoto>(`/visit-tasks/${taskId}/photos`, form, {
    headers: { 'Content-Type': 'multipart/form-data' },
  })
}

export const deleteTaskPhoto = (photoId: number) =>
  api.delete(`/task-photos/${photoId}`)

// Task Catalog
export interface TaskTemplate {
  id: number
  tenantId: number
  order: number
  type: VisitTaskType
  title: string
  description: string | null
  isRequired: boolean
  minPhotos: number | null
  numericUnit: string | null
  isActive: boolean
}

export interface CreateTaskTemplatePayload {
  order: number
  type: VisitTaskType
  title: string
  description?: string | null
  isRequired: boolean
  minPhotos?: number | null
  numericUnit?: string | null
}

export const getTaskTemplates = () => api.get<TaskTemplate[]>('/task-templates')
export const createTaskTemplate = (data: CreateTaskTemplatePayload) =>
  api.post<TaskTemplate>('/task-templates', data)
export const updateTaskTemplate = (id: number, data: CreateTaskTemplatePayload) =>
  api.put<TaskTemplate>(`/task-templates/${id}`, data)
export const deleteTaskTemplate = (id: number) => api.delete(`/task-templates/${id}`)

// Coverage
export const getCoverage = () => api.get<CoverageRecord[]>('/coverage')

export interface CoverageRecord {
  pdvId: number
  pdvName: string
  pdvCode: string
  channel: string
  city: string
  lastPromoterName: string | null
  lastVisitDate: string | null
  daysSinceVisit: number | null
  lastScore: number | null
}

// Executed Tasks
export interface ExecutedTaskFilters {
  dateFrom?: string
  dateTo?: string
  userId?: number
  pointOfSaleId?: number
  status?: string
}

export interface ExecutedTask {
  taskId: number
  taskTitle: string
  taskType: string
  taskStatus: string
  reviewComment: string | null
  visitDate: string
  visitStatus: string
  promoterName: string
  pdvName: string
  pdvCode: string | null
  numericValue: string | null
  textValue: string | null
  checklistValue: string | null
  photoPaths: string[]
}

export const getExecutedTasks = (filters: ExecutedTaskFilters = {}) =>
  api.get<ExecutedTask[]>('/tasks/executed', { params: filters })
