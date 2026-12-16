import { createApiClient } from '@total-report/core-contract/api-client';
import {
  createClient,
  createConfig,
} from '@total-report/core-contract/client/runtime';
import {
  clearSessionTokens,
  emitUnauthorized,
  isAuthApiPath,
  refreshAccessToken,
} from './auth-session.js';
import { getAccessToken } from './auth-storage.js';

export const CORE_SERVICE_BASE_URL =
  process.env.CORE_SERVICE_BASE_URL || 'http://localhost:3030';
const baseUrl = CORE_SERVICE_BASE_URL;

const withAuthHeaders = (
  input: RequestInfo | URL,
  init?: RequestInit,
): Request => {
  const request = new Request(input, init);
  const headers = new Headers(request.headers);
  const accessToken = getAccessToken();
  if (accessToken) {
    headers.set('Authorization', `Bearer ${accessToken}`);
  } else {
    headers.delete('Authorization');
  }
  return new Request(request, { headers });
};

const authAwareFetch: typeof globalThis.fetch = async (input, init) => {
  const request = withAuthHeaders(input, init);
  // The body can only be read once, so keep a copy for the retry.
  const retryRequest = request.clone();
  const response = await globalThis.fetch(request);

  if (response.status !== 401 || isAuthApiPath(request.url)) {
    return response;
  }

  const refreshed = await refreshAccessToken();
  if (!refreshed) {
    clearSessionTokens();
    emitUnauthorized();
    return response;
  }

  const retried = await globalThis.fetch(withAuthHeaders(retryRequest));

  if (retried.status === 401) {
    clearSessionTokens();
    emitUnauthorized();
  }

  return retried;
};

/** Authenticated Hey API client for React Query options. */
export const client = createClient(
  createConfig({
    baseUrl,
    fetch: authAwareFetch,
  }),
);

// Hey API throws parsed bodies on non-2xx; attach HTTP status so RQ can skip 401 retries.
client.interceptors.error.use((error, response) => {
  const status = response?.status;
  if (status === undefined) {
    return error;
  }
  if (typeof error === 'object' && error !== null) {
    return Object.assign(error, { status });
  }
  return { status, body: error };
});

/** Public `{ status, body }` client for auth flows. */
export const publicClient = createApiClient({
  baseUrl,
});

/** Authenticated `{ status, body }` client for auth flows. */
export const authenticatedClient = createApiClient({
  baseUrl,
  fetch: authAwareFetch,
});
