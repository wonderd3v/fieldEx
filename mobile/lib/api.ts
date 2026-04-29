import axios from 'axios';
import { getToken } from './auth';
import { API_BASE_URL } from './env';

export const api = axios.create({ baseURL: API_BASE_URL });

let unauthorizedHandler: (() => void) | null = null;
export const setUnauthorizedHandler = (fn: () => void) => {
  unauthorizedHandler = fn;
};

api.interceptors.request.use(async (config) => {
  const token = await getToken();
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});

api.interceptors.response.use(
  (r) => r,
  (err) => {
    if (err.response?.status === 401) {
      unauthorizedHandler?.();
    }
    return Promise.reject(err);
  }
);

// ── Types (copied from frontend/src/lib/api.ts, trimmed to mercaderista surface) ──

export const ROLE_LABELS: Record<string, string> = {
  Director: 'Director',
  Supervisor: 'Supervisor',
  Promoter: 'Mercaderista',
};

export interface LoginRequest {
  username: string;
  password: string;
}

export interface LoginResponse {
  accessToken: string;
  id: number;
  username: string;
  name: string;
  role: string;
}

export interface Visit {
  id: number;
  userId: number;
  userName: string;
  pointOfSaleId: number;
  pdvName: string;
  pdvAddress: string;
  plannedDate: string;
  status: string;
  checkInAt?: string;
  checkOutAt?: string;
  score?: number;
  notes?: string;
  itineraryId?: number;
  checkInGeoWarning?: boolean;
  checkInDistanceMeters?: number;
}

export type VisitTaskType = 'Photo' | 'Checklist' | 'Numeric' | 'Text';
export type VisitTaskStatus = 'Pending' | 'Completed' | 'Approved' | 'Rejected';

export interface TaskPhoto {
  id: number;
  visitTaskId: number;
  url: string;
  uploadedAt: string;
  uploadedById: number;
}

export interface VisitTask {
  id: number;
  visitId: number;
  sourceTaskId: number | null;
  isSystemTask: boolean;
  order: number;
  type: VisitTaskType;
  title: string;
  description: string | null;
  isRequired: boolean;
  minPhotos: number | null;
  numericUnit: string | null;
  status: VisitTaskStatus;
  completedNumericValue: number | null;
  completedTextValue: string | null;
  completedBool: boolean | null;
  completedAt: string | null;
  reviewedById: number | null;
  reviewedAt: string | null;
  reviewComment: string | null;
  photos: TaskPhoto[];
}

export interface CompleteVisitTaskPayload {
  numericValue?: number | null;
  textValue?: string | null;
  completedBool?: boolean | null;
}

// ── Auth ──────────────────────────────────────────────────────────────────────

export const login = (username: string, password: string) =>
  api.post<LoginResponse>('/auth/login', { username, password });

// ── Visits ────────────────────────────────────────────────────────────────────

export const listVisits = (date: string) =>
  api.get<Visit[]>('/visits', { params: { date } });

export const checkInVisit = (id: number, data: { latitude: number; longitude: number }) =>
  api.post(`/visits/${id}/checkin`, data);

export const checkOutVisit = (
  id: number,
  data: { latitude: number; longitude: number; notes?: string }
) => api.post(`/visits/${id}/checkout`, data);

// ── Tasks ─────────────────────────────────────────────────────────────────────

export const listVisitTasks = (visitId: number) =>
  api.get<VisitTask[]>(`/visits/${visitId}/tasks`);

export const completeVisitTask = (taskId: number, data: CompleteVisitTaskPayload) =>
  api.post<VisitTask>(`/visit-tasks/${taskId}/complete`, data);

export const uploadTaskPhoto = (
  taskId: number,
  file: { uri: string; name: string; type: string }
) => {
  const form = new FormData();
  // React Native FormData accepts { uri, name, type } as a file value
  form.append('file', file as unknown as Blob);
  return api.post<TaskPhoto>(`/visit-tasks/${taskId}/photos`, form, {
    headers: { 'Content-Type': 'multipart/form-data' },
  });
};

export const deleteTaskPhoto = (photoId: number) =>
  api.delete(`/task-photos/${photoId}`);
