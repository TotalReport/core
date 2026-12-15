const ACCESS_TOKEN_KEY = 'total-report.accessToken';
const REFRESH_TOKEN_KEY = 'total-report.refreshToken';

export type StoredTokens = {
  accessToken: string;
  refreshToken: string;
  expiresIn: number;
};

export const loadTokens = (): StoredTokens | null => {
  const accessToken = localStorage.getItem(ACCESS_TOKEN_KEY);
  const refreshToken = localStorage.getItem(REFRESH_TOKEN_KEY);
  const expiresIn = localStorage.getItem('total-report.expiresIn');

  if (!accessToken || !refreshToken) {
    return null;
  }

  return {
    accessToken,
    refreshToken,
    expiresIn: expiresIn ? Number(expiresIn) : 0,
  };
};

export const saveTokens = (tokens: StoredTokens): void => {
  localStorage.setItem(ACCESS_TOKEN_KEY, tokens.accessToken);
  localStorage.setItem(REFRESH_TOKEN_KEY, tokens.refreshToken);
  localStorage.setItem('total-report.expiresIn', String(tokens.expiresIn));
};

export const clearTokens = (): void => {
  localStorage.removeItem(ACCESS_TOKEN_KEY);
  localStorage.removeItem(REFRESH_TOKEN_KEY);
  localStorage.removeItem('total-report.expiresIn');
};

export const getAccessToken = (): string | null =>
  localStorage.getItem(ACCESS_TOKEN_KEY);

export const getRefreshToken = (): string | null =>
  localStorage.getItem(REFRESH_TOKEN_KEY);
