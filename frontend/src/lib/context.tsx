'use client';

import React, { createContext, useContext, useEffect, useState } from 'react';
import { API_URL } from './api';

export interface AuthUser {
  id: string;
  email: string;
  fullName: string;
  role: string;
  sectionId?: string | null;
}

interface AppContextValue {
  dataSaver: boolean;
  toggleDataSaver: () => void;
  token: string | null;
  user: AuthUser | null;
  authLoading: boolean;
  login: (token: string, user: AuthUser) => void;
  logout: () => void;
}

const AppContext = createContext<AppContextValue>({
  dataSaver: false,
  toggleDataSaver: () => {},
  token: null,
  user: null,
  authLoading: true,
  login: () => {},
  logout: () => {},
});

export function AppProvider({ children }: { children: React.ReactNode }) {
  const [dataSaver, setDataSaver] = useState(false);
  const [token, setToken] = useState<string | null>(null);
  const [user, setUser] = useState<AuthUser | null>(null);
  const [authLoading, setAuthLoading] = useState(true);

  useEffect(() => {
    try {
      const savedSaver = localStorage.getItem('community_data_saver');
      if (savedSaver === 'true') setDataSaver(true);

      const savedToken = localStorage.getItem('community_auth_token');
      if (savedToken) {
        fetch(`${API_URL}/api/auth/me`, {
          headers: { Authorization: `Bearer ${savedToken}` },
        })
          .then((r) => (r.ok ? r.json() : Promise.reject()))
          .then((data) => {
            setToken(savedToken);
            setUser(data.user);
          })
          .catch(() => {
            localStorage.removeItem('community_auth_token');
          })
          .finally(() => setAuthLoading(false));
        return;
      }
    } catch {
      // ignore storage errors
    }
    setAuthLoading(false);
  }, []);

  const toggleDataSaver = () => {
    setDataSaver((prev) => {
      const next = !prev;
      try {
        localStorage.setItem('community_data_saver', String(next));
      } catch {}
      return next;
    });
  };

  const login = (nextToken: string, nextUser: AuthUser) => {
    setToken(nextToken);
    setUser(nextUser);
    try {
      localStorage.setItem('community_auth_token', nextToken);
    } catch {}
  };

  const logout = () => {
    setToken(null);
    setUser(null);
    try {
      localStorage.removeItem('community_auth_token');
    } catch {}
  };

  return (
    <AppContext.Provider
      value={{ dataSaver, toggleDataSaver, token, user, authLoading, login, logout }}
    >
      {children}
    </AppContext.Provider>
  );
}

export function useApp() {
  return useContext(AppContext);
}
