import {
  initClient,
  tsRestFetchApi,
  type ApiFetcher,
} from "@ts-rest/core";
import { initTsrReactQuery } from "@ts-rest/react-query/v5";
import { contract } from "@total-report/core-contract/contract";
import { getAccessToken } from "./auth-storage.js";
import {
  clearSessionTokens,
  emitUnauthorized,
  isAuthApiPath,
  refreshAccessToken,
} from "./auth-session.js";

const baseUrl =
  process.env.CORE_SERVICE_BASE_URL || "http://localhost:3030";

const authBaseHeaders = {
  authorization: () => {
    const accessToken = getAccessToken();
    return accessToken ? `Bearer ${accessToken}` : "";
  },
};

/**
 * On 401: try refresh once, retry the request; if refresh fails, clear session
 * so RequireAuth can send the user to /login.
 */
const authAwareFetchApi: ApiFetcher = async (args) => {
  const response = await tsRestFetchApi(args);

  if (response.status !== 401 || isAuthApiPath(args.path)) {
    return response;
  }

  const refreshed = await refreshAccessToken();
  if (!refreshed) {
    clearSessionTokens();
    emitUnauthorized();
    return response;
  }

  const accessToken = getAccessToken();
  const retried = await tsRestFetchApi({
    ...args,
    headers: {
      ...args.headers,
      authorization: accessToken ? `Bearer ${accessToken}` : "",
    },
  });

  if (retried.status === 401) {
    clearSessionTokens();
    emitUnauthorized();
  }

  return retried;
};

export const publicClient = initClient(contract, {
  baseUrl,
});

export const authenticatedClient = initClient(contract, {
  baseUrl,
  baseHeaders: authBaseHeaders,
  api: authAwareFetchApi,
});

export const api = initTsrReactQuery(contract, {
  baseUrl,
  baseHeaders: authBaseHeaders,
  api: authAwareFetchApi,
});
