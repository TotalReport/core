import path from "node:path";
import { pathToFileURL } from "node:url";
import {
  pluginSchemaName,
  type Disposer,
  type HookContext,
  type PluginLogger,
  type PluginManifest,
  type ServerContext,
  type ServerPlugin,
  type WidgetTypeDefinition,
} from "@total-report/plugin-api";
import {
  registerWidgetComputeFn,
  unregisterWidgetComputeFn,
  type WidgetComputeFn,
} from "../dashboards/compute-registry.js";
import { createPluginApiClient } from "./api-client.js";
import { createPluginDatabase } from "./database.js";
import { withTimeout } from "./version.js";

const ONLOAD_TIMEOUT_MS = 30_000;
const WIDGET_TYPE_ID = /^[a-z][a-z0-9-]{0,31}$/;

export type LoadedPlugin = {
  manifest: PluginManifest;
  dir: string;
  hasUi: boolean;
  plugin: ServerPlugin;
  widgetTypes: Map<string, WidgetTypeDefinition>;
  disposers: Set<Disposer>;
};

const loaded = new Map<string, LoadedPlugin>();
let apiBaseUrl = "http://127.0.0.1:3333";

export const setPluginApiBaseUrl = (baseUrl: string): void => {
  apiBaseUrl = baseUrl;
};

export const getLoadedPlugin = (id: string): LoadedPlugin | undefined =>
  loaded.get(id);

export const createLogger = (pluginId: string): PluginLogger => {
  const prefix = `[plugin:${pluginId}]`;
  return {
    debug: (message, details) => console.debug(prefix, message, details ?? ""),
    info: (message, details) => console.info(prefix, message, details ?? ""),
    warn: (message, details) => console.warn(prefix, message, details ?? ""),
    error: (message, details) => console.error(prefix, message, details ?? ""),
  };
};

export const createHookContext = (manifest: PluginManifest): HookContext => ({
  pluginId: manifest.id,
  version: manifest.version,
  api: createPluginApiClient(apiBaseUrl),
  database: createPluginDatabase(pluginSchemaName(manifest.id)),
  logger: createLogger(manifest.id),
});

/** Imports `server.js` without running any lifecycle method. */
export const importPluginModule = async (dir: string): Promise<ServerPlugin> => {
  const url = pathToFileURL(path.join(dir, "server.js")).href;
  const module = (await import(url)) as { default?: unknown };
  const plugin = module.default as Partial<ServerPlugin> | undefined;
  if (
    plugin === undefined ||
    plugin === null ||
    typeof plugin.onload !== "function"
  ) {
    throw new Error(
      "server.js must default-export a plugin object with an onload(ctx) method.",
    );
  }
  return plugin as ServerPlugin;
};

/**
 * Imports the plugin and runs `onload`. Registrations made during `onload`
 * become live immediately; on failure they are disposed.
 */
export const loadPlugin = async (args: {
  manifest: PluginManifest;
  dir: string;
  hasUi: boolean;
}): Promise<LoadedPlugin> => {
  const { manifest } = args;
  if (loaded.has(manifest.id)) {
    throw new Error(`Plugin "${manifest.id}" is already loaded.`);
  }
  const plugin = await importPluginModule(args.dir);
  const entry: LoadedPlugin = {
    ...args,
    plugin,
    widgetTypes: new Map(),
    disposers: new Set(),
  };
  let loading = true;

  const track = (dispose: () => void): Disposer => {
    const disposer: Disposer = () => {
      if (entry.disposers.delete(disposer)) {
        dispose();
      }
    };
    entry.disposers.add(disposer);
    return disposer;
  };

  const ctx: ServerContext = {
    ...createHookContext(manifest),
    registerWidgetType(definition) {
      if (!loading) {
        throw new Error("Register widget types during onload.");
      }
      validateWidgetType(definition);
      const compute: WidgetComputeFn = (computeCtx) =>
        definition.compute(computeCtx);
      registerWidgetComputeFn(definition.id, compute);
      entry.widgetTypes.set(definition.id, definition);
      return track(() => {
        unregisterWidgetComputeFn(definition.id, compute);
        entry.widgetTypes.delete(definition.id);
      });
    },
  };

  try {
    await withTimeout(plugin.onload(ctx), ONLOAD_TIMEOUT_MS, "onload");
  } catch (error) {
    disposeAll(entry);
    throw error;
  } finally {
    loading = false;
  }
  loaded.set(manifest.id, entry);
  return entry;
};

/** Runs `onunload` and disposes whatever the plugin left registered. */
export const unloadPlugin = async (id: string): Promise<void> => {
  const entry = loaded.get(id);
  if (entry === undefined) {
    return;
  }
  loaded.delete(id);
  try {
    await withTimeout(entry.plugin.onunload?.(), ONLOAD_TIMEOUT_MS, "onunload");
  } catch (error) {
    createLogger(id).error("onunload failed", error);
  }
  disposeAll(entry);
};

const disposeAll = (entry: LoadedPlugin) => {
  for (const disposer of [...entry.disposers]) {
    disposer();
  }
};

const validateWidgetType = (definition: WidgetTypeDefinition) => {
  if (typeof definition?.id !== "string" || !WIDGET_TYPE_ID.test(definition.id)) {
    throw new Error(
      `Widget type id must match ${WIDGET_TYPE_ID} (got ${JSON.stringify(definition?.id)}).`,
    );
  }
  if (typeof definition.title !== "string" || definition.title.length === 0) {
    throw new Error(`Widget type "${definition.id}" needs a title.`);
  }
  for (const key of ["configSchema", "dataSchema"] as const) {
    const schema = definition[key];
    if (schema === null || typeof schema !== "object" || Array.isArray(schema)) {
      throw new Error(`Widget type "${definition.id}" needs a ${key} object.`);
    }
  }
  if (typeof definition.compute !== "function") {
    throw new Error(`Widget type "${definition.id}" needs a compute function.`);
  }
};
