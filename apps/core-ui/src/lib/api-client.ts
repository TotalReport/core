import { initClient } from "@ts-rest/core";
import { initTsrReactQuery } from "@ts-rest/react-query/v5";
import { contract } from "@total-report/core-contract/contract";
import { getAccessToken } from "./auth-storage.js";

const baseUrl =
  process.env.CORE_SERVICE_BASE_URL || "http://localhost:3030";

const authBaseHeaders = {
  authorization: () => {
    const accessToken = getAccessToken();
    return accessToken ? `Bearer ${accessToken}` : "";
  },
};

export const publicClient = initClient(contract, {
  baseUrl,
});

export const authenticatedClient = initClient(contract, {
  baseUrl,
  baseHeaders: authBaseHeaders,
});

export const api = initTsrReactQuery(contract, {
  baseUrl,
  baseHeaders: authBaseHeaders,
});
