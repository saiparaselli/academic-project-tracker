import React, { createContext, useContext, useEffect, useState, useCallback } from 'react';
import { authAPI } from '../services/api';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(() => {
    try {
      const saved = localStorage.getItem('trackai_user');
      return saved ? JSON.parse(saved) : null;
    } catch {
      return null;
    }
  });
  const [loading, setLoading] = useState(true);

  const refreshUser = useCallback(async () => {
    const token = localStorage.getItem('trackai_access_token');
    if (!token) {
      setUser(null);
      setLoading(false);
      return;
    }
    try {
      const res = await authAPI.me();
      setUser(res.data);
      localStorage.setItem('trackai_user', JSON.stringify(res.data));
    } catch {
      localStorage.removeItem('trackai_access_token');
      localStorage.removeItem('trackai_refresh_token');
      localStorage.removeItem('trackai_user');
      setUser(null);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    refreshUser();
  }, [refreshUser]);

  const login = async (email, password) => {
    const res = await authAPI.login({ email, password });
    localStorage.setItem('trackai_access_token', res.data.access);
    localStorage.setItem('trackai_refresh_token', res.data.refresh);
    localStorage.setItem('trackai_user', JSON.stringify(res.data.user));
    setUser(res.data.user);
    return res.data.user;
  };

  const register = async (payload) => {
    const res = await authAPI.register(payload);
    localStorage.setItem('trackai_access_token', res.data.access);
    localStorage.setItem('trackai_refresh_token', res.data.refresh);
    localStorage.setItem('trackai_user', JSON.stringify(res.data.user));
    setUser(res.data.user);
    return res.data.user;
  };

  const logout = async () => {
    try {
      const refresh = localStorage.getItem('trackai_refresh_token');
      if (refresh) await authAPI.logout(refresh);
    } catch {
      // Ignore logout network error
    }
    localStorage.removeItem('trackai_access_token');
    localStorage.removeItem('trackai_refresh_token');
    localStorage.removeItem('trackai_user');
    setUser(null);
  };

  return (
    <AuthContext.Provider value={{ user, setUser, loading, login, register, logout, refreshUser }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}
