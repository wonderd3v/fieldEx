export interface AuthUser {
  id?: number
  username: string
  name: string
  role: string
  tenantId?: number
  tenantName?: string
}

export const getUser = (): AuthUser | null => {
  const s = localStorage.getItem('user')
  return s ? JSON.parse(s) : null
}

export const setAuth = (token: string, user: AuthUser) => {
  localStorage.setItem('token', token)
  localStorage.setItem('user', JSON.stringify(user))
}

export const clearAuth = () => {
  localStorage.removeItem('token')
  localStorage.removeItem('user')
}

export const isAuthenticated = () => !!localStorage.getItem('token')
export const hasSelectedTenant = () => !!getUser()?.tenantId
