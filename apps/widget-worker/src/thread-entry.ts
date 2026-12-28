import { pathToFileURL } from "node:url";
import { parentPort, workerData } from "node:worker_threads";
import {
  WIDGET_TYPE_ID_PATTERN,
  pluginSchemaName,
  type HookContext,
  type JsonObject,
  type JsonSchema,
  type PluginDatabase,
  type PluginLogger,
  type UpgradeInfo,
  type WidgetPlugin,
} from "@total-report/widget-plugin-api";
import { Ajv } from "ajv";
import pg from "pg";
import { bindPluginApi } from "./plugin-api.js";

const { Pool } = pg;

export type ThreadWorkerData = {
  pluginId: string;
  version: string;
  serverEntryPath: string;
  connectionString: string;
};

export type InspectedWidgetType = {
  id: string;
  title: string;
  configSchema: JsonSchema;
  dataSchema: JsonSchema;
};

export type InspectResult = {
  widgetTypes: InspectedWidgetType[];
  hooks: {
    onInstall: boolean;
    onUpgrade: boolean;
    onUninstall: boolean;
  };
};

export type WorkerRequest =
  | { id: number; kind: "inspect" }
  | {
      id: number;
      kind: "hook";
      hook: "onInstall" | "onUpgrade" | "onUninstall";
      upgradeInfo?: UpgradeInfo;
      apiAccessToken: string;
      coreServiceBaseUrl: string;
    }
  | {
      id: number;
      kind: "compute";
      typeId: string;
      widgetId: string;
      config: JsonObject;
      apiAccessToken: string;
      coreServiceBaseUrl: string;
    }
  | { id: number; kind: "shutdown" };

export type WorkerResponse =
  | { id: number; ok: true; result: unknown }
  | { id: number; ok: false; error: string };

const data = workerData as ThreadWorkerData;
const port = parentPort;
if (port === null) {
  throw new Error("thread-entry must run inside a worker_thread.");
}

const pool = new Pool({
  connectionString: data.connectionString,
  max: 4,
});

const schemaName = pluginSchemaName(data.pluginId);

const boundDatabase = (client: pg.PoolClient): PluginDatabase => ({
  schema: schemaName,
  async query<Row>(sql: string, params?: readonly unknown[]) {
    const result = await client.query(sql, params as unknown[] | undefined);
    return result.rows as Row[];
  },
  async transaction<T>(fn: (db: PluginDatabase) => Promise<T>) {
    return fn(boundDatabase(client));
  },
});

const database: PluginDatabase = {
  schema: schemaName,
  async query<Row>(sql: string, params?: readonly unknown[]) {
    const result = await pool.query(sql, params as unknown[] | undefined);
    return result.rows as Row[];
  },
  async transaction<T>(fn: (db: PluginDatabase) => Promise<T>) {
    const client = await pool.connect();
    try {
      await client.query("BEGIN");
      const result = await fn(boundDatabase(client));
      await client.query("COMMIT");
      return result;
    } catch (error) {
      await client.query("ROLLBACK").catch(() => undefined);
      throw error;
    } finally {
      client.release();
    }
  },
};

const prefix = `[plugin:${data.pluginId}@${data.version}]`;
const logger: PluginLogger = {
  debug: (msg, details) =>
    details === undefined
      ? console.debug(prefix, msg)
      : console.debug(prefix, msg, details),
  info: (msg, details) =>
    details === undefined
      ? console.info(prefix, msg)
      : console.info(prefix, msg, details),
  warn: (msg, details) =>
    details === undefined
      ? console.warn(prefix, msg)
      : console.warn(prefix, msg, details),
  error: (msg, details) =>
    details === undefined
      ? console.error(prefix, msg)
      : console.error(prefix, msg, details),
};

const ajv = new Ajv({
  allErrors: true,
  strict: false,
  validateSchema: true,
});

let loadedPluginPromise: Promise<WidgetPlugin> | undefined;

const isPlainObject = (value: unknown): value is Record<string, unknown> =>
  value !== null && typeof value === "object" && !Array.isArray(value);

const loadPluginModule = async (): Promise<WidgetPlugin> => {
  if (loadedPluginPromise === undefined) {
    loadedPluginPromise = (async () => {
      const url = pathToFileURL(data.serverEntryPath).href;
      const mod = (await import(url)) as { default?: unknown };
      const plugin = mod.default;
      if (!isPlainObject(plugin)) {
        throw new Error(
          "server.js must default-export a widget plugin object.",
        );
      }
      if (!isPlainObject(plugin.widgetTypes)) {
        throw new Error('Plugin default export must define "widgetTypes".');
      }
      for (const [typeId, rawDef] of Object.entries(plugin.widgetTypes)) {
        if (!WIDGET_TYPE_ID_PATTERN.test(typeId)) {
          throw new Error(
            `Widget type id "${typeId}" must match ${WIDGET_TYPE_ID_PATTERN}.`,
          );
        }
        if (!isPlainObject(rawDef)) {
          throw new Error(`Widget type "${typeId}" definition must be an object.`);
        }
        if (typeof rawDef.title !== "string" || rawDef.title.trim().length === 0) {
          throw new Error(`Widget type "${typeId}" must have a non-empty title.`);
        }
        if (
          !isPlainObject(rawDef.configSchema) ||
          rawDef.configSchema["type"] !== "object"
        ) {
          throw new Error(
            `Widget type "${typeId}" configSchema must be a JSON Schema with root type "object".`,
          );
        }
        if (!isPlainObject(rawDef.dataSchema)) {
          throw new Error(
            `Widget type "${typeId}" dataSchema must be a JSON Schema object.`,
          );
        }
        ajv.compile(rawDef.configSchema);
        ajv.compile(rawDef.dataSchema);
        if (typeof rawDef.compute !== "function") {
          throw new Error(`Widget type "${typeId}" must define compute(ctx).`);
        }
      }
      return plugin as unknown as WidgetPlugin;
    })();
  }
  return loadedPluginPromise;
};

const handleRequest = async (req: WorkerRequest): Promise<unknown> => {
  if (req.kind === "shutdown") {
    await pool.end().catch(() => undefined);
    setImmediate(() => process.exit(0));
    return null;
  }

  const plugin = await loadPluginModule();

  if (req.kind === "inspect") {
    const result: InspectResult = {
      widgetTypes: Object.entries(plugin.widgetTypes).map(([id, def]) => ({
        id,
        title: def.title.trim(),
        configSchema: def.configSchema,
        dataSchema: def.dataSchema,
      })),
      hooks: {
        onInstall: typeof plugin.onInstall === "function",
        onUpgrade: typeof plugin.onUpgrade === "function",
        onUninstall: typeof plugin.onUninstall === "function",
      },
    };
    return result;
  }

  const controller = new AbortController();
  const baseCtx: HookContext = {
    pluginId: data.pluginId,
    version: data.version,
    database,
    api: bindPluginApi(req.coreServiceBaseUrl, req.apiAccessToken),
    logger,
    signal: controller.signal,
  };

  if (req.kind === "hook") {
    if (req.hook === "onInstall" && plugin.onInstall !== undefined) {
      await plugin.onInstall(baseCtx);
    } else if (req.hook === "onUpgrade" && plugin.onUpgrade !== undefined) {
      await plugin.onUpgrade(baseCtx, req.upgradeInfo!);
    } else if (req.hook === "onUninstall" && plugin.onUninstall !== undefined) {
      await plugin.onUninstall(baseCtx);
    }
    return null;
  }

  const def = plugin.widgetTypes[req.typeId];
  if (def === undefined) {
    throw new Error(
      `Plugin "${data.pluginId}" does not define widget type "${req.typeId}".`,
    );
  }
  const output = await def.compute({
    ...baseCtx,
    widgetId: req.widgetId,
    config: req.config,
  });
  if (output === null || typeof output !== "object") {
    throw new Error(
      `Widget type "${req.typeId}" compute() must return a JSON object or array.`,
    );
  }
  return output;
};

port.on("message", (req: WorkerRequest) => {
  void (async () => {
    try {
      const result = await handleRequest(req);
      const response: WorkerResponse = { id: req.id, ok: true, result };
      port.postMessage(response);
    } catch (error) {
      const response: WorkerResponse = {
        id: req.id,
        ok: false,
        error: error instanceof Error ? error.message : String(error),
      };
      port.postMessage(response);
    }
  })();
});
