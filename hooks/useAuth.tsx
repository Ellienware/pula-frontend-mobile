import React, { createContext, useContext, useEffect, useMemo, useState, useCallback } from 'react';
import { onUnauthorized } from '../lib/apiClient';
import { markSessionExpired } from '../lib/sessionNotice';
import { clearToken, getToken, setToken } from '../lib/tokenStorage';
import { authApi } from '../services/authApi';
import type { LoginRequest, RegisterRequest, UserResponse } from '../types/api';

interface AuthContextValue {
  user: UserResponse | null;
  /** True while restoring a session from secure storage on cold start. */
  isLoading: boolean;
  isAuthenticated: boolean;
  login: (req: LoginRequest) => Promise<void>;
  register: (req: RegisterRequest) => Promise<void>;
  logout: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<UserResponse | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  // Session restoration: on cold start, if a token is present, verify it's
  // still valid by calling /auth/me rather than trusting it blindly (it may
  // have expired — the backend's tokens last 24h with no refresh endpoint).
  useEffect(() => {
    (async () => {
      const token = await getToken();
      if (!token) {
        setIsLoading(false);
        return;
      }
      try {
        const me = await authApi.me();
        setUser(me);
      } catch {
        await clearToken();
      } finally {
        setIsLoading(false);
      }
    })();
  }, []);

  // Any 401 from any API call clears the session and drops the user back to login.
  useEffect(() => {
    return onUnauthorized(() => {
      markSessionExpired();
      setUser(null);
      clearToken();
    });
  }, []);

  const login = useCallback(async (req: LoginRequest) => {
    const res = await authApi.login(req);
    await setToken(res.token);
    setUser(res.user);
  }, []);

  const register = useCallback(async (req: RegisterRequest) => {
    const res = await authApi.register(req);
    await setToken(res.token);
    setUser(res.user);
  }, []);

  const logout = useCallback(async () => {
    await clearToken();
    setUser(null);
  }, []);

  const value = useMemo<AuthContextValue>(
    () => ({ user, isLoading, isAuthenticated: !!user, login, register, logout }),
    [user, isLoading, login, register, logout],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within AuthProvider');
  return ctx;
}
