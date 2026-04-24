import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';
import { login as apiLogin, setUnauthorizedHandler } from './api';
import * as authStore from './auth';

export interface AuthUser {
  id: number;
  username: string;
  name: string;
  role: string;
}

interface AuthContextType {
  token: string | null;
  user: AuthUser | null;
  loading: boolean;
  login: (username: string, password: string) => Promise<void>;
  logout: () => Promise<void>;
}

const AuthContext = createContext<AuthContextType | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [token, setToken] = useState<string | null>(null);
  const [user, setUser] = useState<AuthUser | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    (async () => {
      const [t, u] = await Promise.all([
        authStore.getToken(),
        authStore.getUser<AuthUser>(),
      ]);
      setToken(t);
      setUser(u);
      setLoading(false);
    })();
  }, []);

  useEffect(() => {
    setUnauthorizedHandler(async () => {
      await Promise.all([authStore.clearToken(), authStore.clearUser()]);
      setToken(null);
      setUser(null);
    });
  }, []);

  const login = async (username: string, password: string) => {
    const res = await apiLogin(username, password);
    const { accessToken, ...userData } = res.data;
    if (userData.role !== 'Promoter') {
      throw new Error('Esta app es para mercaderistas únicamente.');
    }
    await Promise.all([authStore.saveToken(accessToken), authStore.saveUser(userData)]);
    setToken(accessToken);
    setUser(userData);
  };

  const logout = async () => {
    await Promise.all([authStore.clearToken(), authStore.clearUser()]);
    setToken(null);
    setUser(null);
  };

  return (
    <AuthContext.Provider value={{ token, user, loading, login, logout }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}
