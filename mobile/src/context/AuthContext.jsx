import { useQueryClient } from '@tanstack/react-query';
import React, { createContext, useContext, useEffect, useState } from 'react';
import { authApi } from '../services/api';
import { ApiClientError } from '../services/apiClient';
import { getStoredAuthToken, setStoredAuthToken } from '../services/storage';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const queryClient = useQueryClient();
  const [user, setUser] = useState(null);
  const [isInitializing, setIsInitializing] = useState(true);

  useEffect(() => {
    let active = true;
    async function restoreSession() {
      try {
        const token = await getStoredAuthToken();
        if (!token) {
          return;
        }
        const res = await authApi.me();
        if (active) {
          setUser(res.data.user);
        }
      } catch (err) {
        if (err instanceof ApiClientError && err.statusCode === 401) {
          await setStoredAuthToken(null);
        }
      } finally {
        if (active) {
          setIsInitializing(false);
        }
      }
    }
    void restoreSession();
    return () => {
      active = false;
    };
  }, []);

  async function login({ email, password }) {
    const res = await authApi.login({ email, password });
    await setStoredAuthToken(res.data.token);
    setUser(res.data.user);
    queryClient.clear();
    return res.data.user;
  }

  async function signup({ name, email, password }) {
    const res = await authApi.signup({ name, email, password });
    await setStoredAuthToken(res.data.token);
    setUser(res.data.user);
    queryClient.clear();
    return res.data.user;
  }

  async function logout() {
    try {
      await authApi.logout();
    } catch {
      // Clear local session even if backend is unreachable
    }
    await setStoredAuthToken(null);
    setUser(null);
    queryClient.clear();
  }

  async function refreshUser() {
    const res = await authApi.me();
    setUser(res.data.user);
    return res.data.user;
  }

  async function updatePreferences(patch) {
    const res = await authApi.updatePreferences(patch);
    setUser(res.data.user);
    return res.data.user;
  }

  return (
    <AuthContext.Provider
      value={{
        user,
        isAuthenticated: Boolean(user),
        isInitializing,
        login,
        signup,
        logout,
        refreshUser,
        updatePreferences,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used inside AuthProvider');
  }
  return ctx;
}
