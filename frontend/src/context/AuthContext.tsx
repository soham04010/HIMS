'use client';

import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import api from '@/lib/api';
import { User, UserRole } from '@/lib/types';

interface RegisterPayload {
  name: string;
  email: string;
  password: string;
  role: 'RECEPTION' | 'DOCTOR' | 'BILLING';
  department?: string;
  speciality?: string;
}

interface AuthContextValue {
  user: User | null;
  token: string | null;
  loading: boolean;
  login: (email: string, password: string) => Promise<User>;
  register: (payload: RegisterPayload) => Promise<User>;
  logout: () => void;
  hasRole: (...roles: UserRole[]) => boolean;
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [token, setToken] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const router = useRouter();

  useEffect(() => {
    const savedToken = localStorage.getItem('hims_token');
    const savedUser = localStorage.getItem('hims_user');
    if (savedToken && savedUser) {
      setToken(savedToken);
      try {
        setUser(JSON.parse(savedUser) as User);
      } catch {
        localStorage.removeItem('hims_user');
      }
      api
        .get('/auth/me')
        .then((res) => {
          if (res.data?.user) {
            setUser(res.data.user);
            localStorage.setItem('hims_user', JSON.stringify(res.data.user));
          }
        })
        .catch(() => {
          localStorage.removeItem('hims_token');
          localStorage.removeItem('hims_user');
          setToken(null);
          setUser(null);
        })
        .finally(() => setLoading(false));
    } else {
      setLoading(false);
    }
  }, []);

  const persistSession = useCallback(
    (newToken: string, newUser: User) => {
      localStorage.setItem('hims_token', newToken);
      localStorage.setItem('hims_user', JSON.stringify(newUser));
      setToken(newToken);
      setUser(newUser);
      router.push('/dashboard');
    },
    [router]
  );

  const login = useCallback(
    async (email: string, password: string) => {
      const res = await api.post('/auth/login', { email, password });
      persistSession(res.data.token, res.data.user);
      return res.data.user as User;
    },
    [persistSession]
  );

  const register = useCallback(
    async (payload: RegisterPayload) => {
      const res = await api.post('/auth/register', payload);
      persistSession(res.data.token, res.data.user);
      return res.data.user as User;
    },
    [persistSession]
  );

  const logout = useCallback(() => {
    localStorage.removeItem('hims_token');
    localStorage.removeItem('hims_user');
    setToken(null);
    setUser(null);
    router.push('/login');
  }, [router]);

  const hasRole = useCallback(
    (...roles: UserRole[]) => {
      if (!user) return false;
      return roles.includes(user.role);
    },
    [user]
  );

  return (
    <AuthContext.Provider value={{ user, token, loading, login, register, logout, hasRole }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}
