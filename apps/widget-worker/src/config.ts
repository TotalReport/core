import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

const baseDbUrl = (): string => {
  const raw = process.env["DB_URL"];
  if (!raw) {
    throw new Error("DB_URL environment variable is required.");
  }
  return raw;
};

export const buildRoleConnectionString = (
  username: string,
  password: string,
): string => {
  const url = new URL(baseDbUrl());
  url.username = username;
  url.password = password;
  return url.toString();
};

export const widgetWorkerDbUrl = (): string => {
  const explicit = process.env["WIDGET_WORKER_DB_URL"]?.trim();
  if (explicit) {
    return explicit;
  }
  const password =
    process.env["WIDGET_WORKER_DB_PASSWORD"]?.trim() || "widget_worker";
  return buildRoleConnectionString("widget_worker", password);
};

export const workerConcurrency = (): number => {
  const parsed = Number.parseInt(
    process.env["WIDGET_WORKER_CONCURRENCY"] ?? "",
    10,
  );
  return Number.isFinite(parsed) && parsed > 0 ? parsed : 4;
};

export const calculationTimeoutMs = (): number => {
  const parsed = Number.parseInt(
    process.env["WIDGET_CALCULATION_TIMEOUT_MS"] ?? "",
    10,
  );
  return Number.isFinite(parsed) && parsed > 0 ? parsed : 60_000;
};

export const pluginHookTimeoutMs = (): number => {
  const parsed = Number.parseInt(
    process.env["PLUGIN_HOOK_TIMEOUT_MS"] ?? "",
    10,
  );
  return Number.isFinite(parsed) && parsed > 0 ? parsed : 5 * 60_000;
};

export const workerHealthPort = (): number => {
  const parsed = Number.parseInt(
    process.env["WIDGET_WORKER_HEALTH_PORT"] ?? "",
    10,
  );
  return Number.isFinite(parsed) && parsed > 0 ? parsed : 3335;
};

export const pluginsCacheDir = (): string =>
  path.resolve(
    process.env["PLUGINS_CACHE_DIR"] ||
      path.join(os.tmpdir(), "total-report-widget-worker-plugins"),
  );

/** Without `PLUGINS_DEFAULT_DIR`, falls back to the monorepo `plugins/` folder (dev). */
export const defaultPluginsDir = (): string =>
  process.env["PLUGINS_DEFAULT_DIR"] ||
  fileURLToPath(new URL("../../../plugins", import.meta.url));

export const coreServiceBaseUrl = (): string => {
  const raw = process.env["CORE_SERVICE_BASE_URL"]?.trim();
  if (!raw) {
    throw new Error("CORE_SERVICE_BASE_URL environment variable is required.");
  }
  return raw.replace(/\/+$/, "");
};
