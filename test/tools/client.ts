import { createApiClient } from "@total-report/core-contract/api-client";

const port = process.env["CORE_SERVICE_PORT"];
const baseUrl = `http://localhost:${port}`;

const createClient = (token?: string) =>
  createApiClient({
    baseUrl,
    headers: token ? { Authorization: `Bearer ${token}` } : {},
  });

/** Client for public routes (register, login, healthcheck, etc.). */
export const publicClient = createClient();

/** Client authenticated with a specific access token. */
export const authenticatedClient = (token: string) => createClient(token);
