import { useQueryClient } from '@tanstack/react-query';
import type { MeResponse } from '@total-report/core-contract/client';
import {
  createContext,
  type PropsWithChildren,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from 'react';
import { authenticatedClient, publicClient } from '@/lib/api-client.js';
import { onUnauthorized } from '@/lib/auth-session.js';
import {
  clearTokens,
  getRefreshToken,
  loadTokens,
  type StoredTokens,
  saveTokens,
} from '@/lib/auth-storage.js';

// Works for now, but requires refactoring. Too complex.

export type AuthUser = MeResponse;

type AuthContextValue = {
  user: AuthUser | null;
  isAuthenticated: boolean;
  isBootstrapping: boolean;
  login: (email: string, password: string) => Promise<LoginResult>;
  register: (
    email: string,
    password: string,
    name?: string,
  ) => Promise<RegisterResult>;
  logout: () => Promise<void>;
};

type LoginResult =
  | { ok: true }
  | { ok: false; reason: 'invalid_credentials' | 'forbidden' | 'unknown' };

type RegisterResult =
  | { ok: true; needsLogin: boolean }
  | { ok: false; reason: 'email_taken' | 'unknown' };

const AuthContext = createContext<AuthContextValue | null>(null);

export const AuthProvider = ({ children }: PropsWithChildren) => {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [isBootstrapping, setIsBootstrapping] = useState(true);
  const queryClient = useQueryClient();

  const applyTokens = useCallback((tokens: StoredTokens) => {
    saveTokens(tokens);
  }, []);

  const clearSession = useCallback(() => {
    clearTokens();
    setUser(null);
  }, []);

  const loadCurrentUser = useCallback(async () => {
    const tokens = loadTokens();
    if (!tokens) {
      setUser(null);
      return;
    }

    const response = await authenticatedClient.me();
    if (response.status === 200) {
      setUser(response.body as AuthUser);
      return;
    }

    clearSession();
  }, [clearSession]);

  useEffect(() => {
    loadCurrentUser().finally(() => setIsBootstrapping(false));
  }, [loadCurrentUser]);

  useEffect(() => {
    return onUnauthorized(() => {
      clearSession();
      queryClient.clear();
    });
  }, [clearSession, queryClient]);

  const login = useCallback(
    async (email: string, password: string): Promise<LoginResult> => {
      const response = await publicClient.login({ body: { email, password } });

      if (response.status === 401) {
        return { ok: false, reason: 'invalid_credentials' };
      }
      if (response.status === 403) {
        return { ok: false, reason: 'forbidden' };
      }
      if (response.status !== 200) {
        return { ok: false, reason: 'unknown' };
      }

      const body = response.body as {
        user: AuthUser;
        tokens: StoredTokens;
      };
      applyTokens(body.tokens);
      setUser(body.user);
      await queryClient.invalidateQueries();
      return { ok: true };
    },
    [applyTokens, queryClient],
  );

  const register = useCallback(
    async (
      email: string,
      password: string,
      name?: string,
    ): Promise<RegisterResult> => {
      const response = await publicClient.register({
        body: { email, password, name },
      });

      if (response.status === 400) {
        return { ok: false, reason: 'email_taken' };
      }
      if (response.status !== 201) {
        return { ok: false, reason: 'unknown' };
      }

      const body = response.body as AuthUser;
      if (body.isEmailVerified) {
        const loginResult = await login(email, password);
        if (loginResult.ok) {
          return { ok: true, needsLogin: false };
        }
        return { ok: true, needsLogin: true };
      }

      return { ok: true, needsLogin: true };
    },
    [login],
  );

  const logout = useCallback(async () => {
    const refreshToken = getRefreshToken();
    if (refreshToken) {
      await publicClient.logout({ body: { refreshToken } });
    }
    clearSession();
    await queryClient.invalidateQueries();
  }, [clearSession, queryClient]);

  const value = useMemo<AuthContextValue>(
    () => ({
      user,
      isAuthenticated: user !== null,
      isBootstrapping,
      login,
      register,
      logout,
    }),
    [user, isBootstrapping, login, register, logout],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
};

export const useAuth = (): AuthContextValue => {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within AuthProvider');
  }
  return context;
};
