import {
  clearTokens,
  getRefreshToken,
  saveTokens,
} from '@/lib/auth-storage.js';

const baseUrl = process.env.CORE_SERVICE_BASE_URL || 'http://localhost:3030';

type UnauthorizedListener = () => void;

const unauthorizedListeners = new Set<UnauthorizedListener>();

/** Subscribe to forced logout (expired/invalid session). Returns unsubscribe. */
export const onUnauthorized = (
  listener: UnauthorizedListener,
): (() => void) => {
  unauthorizedListeners.add(listener);
  return () => {
    unauthorizedListeners.delete(listener);
  };
};

export const emitUnauthorized = (): void => {
  for (const listener of unauthorizedListeners) {
    listener();
  }
};

let refreshInFlight: Promise<boolean> | null = null;

/**
 * Exchange the stored refresh token for a new access/refresh pair.
 * Concurrent callers share one in-flight request.
 */
export const refreshAccessToken = async (): Promise<boolean> => {
  if (refreshInFlight) {
    return refreshInFlight;
  }

  refreshInFlight = doRefresh().finally(() => {
    refreshInFlight = null;
  });

  return refreshInFlight;
};

const doRefresh = async (): Promise<boolean> => {
  const refreshToken = getRefreshToken();
  if (!refreshToken) {
    return false;
  }

  try {
    const response = await fetch(`${baseUrl}/v1/auth/refresh`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ refreshToken }),
    });

    if (!response.ok) {
      return false;
    }

    const body = (await response.json()) as {
      accessToken?: string;
      refreshToken?: string;
      expiresIn?: number;
    };

    if (!body.accessToken || !body.refreshToken) {
      return false;
    }

    saveTokens({
      accessToken: body.accessToken,
      refreshToken: body.refreshToken,
      expiresIn: body.expiresIn ?? 0,
    });
    return true;
  } catch {
    return false;
  }
};

export const clearSessionTokens = (): void => {
  clearTokens();
};

export const isAuthApiPath = (path: string): boolean =>
  path.includes('/v1/auth/');
