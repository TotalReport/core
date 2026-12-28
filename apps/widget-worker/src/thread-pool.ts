import path from "node:path";
import { Worker } from "node:worker_threads";
import type { JsonObject, UpgradeInfo } from "@total-report/widget-plugin-api";
import {
  mintPluginApiAuth,
  type PluginCalculation,
} from "./plugin-api-auth.js";
import type {
  InspectResult,
  ThreadWorkerData,
  WorkerRequest,
  WorkerResponse,
} from "./thread-entry.js";

export type { InspectedWidgetType, InspectResult } from "./thread-entry.js";

type DistributiveOmit<T, K extends PropertyKey> = T extends unknown
  ? Omit<T, K>
  : never;

type WorkerPayload = DistributiveOmit<WorkerRequest, "id">;

type PendingCall = {
  resolve: (value: unknown) => void;
  reject: (error: Error) => void;
  timer: ReturnType<typeof setTimeout>;
};

type PluginThread = {
  pluginId: string;
  version: string;
  dir: string;
  connectionString: string;
  worker: Worker;
  pending: Map<number, PendingCall>;
  dead: boolean;
};

/** Registered active directory and credentials per pluginId. */
const activeSpecs = new Map<
  string,
  { version: string; dir: string; connectionString: string }
>();

const threads = new Map<string, PluginThread>();
let nextRequestId = 1;

export const setActivePluginSpec = (
  pluginId: string,
  spec: { version: string; dir: string; connectionString: string },
): void => {
  const existing = activeSpecs.get(pluginId);
  activeSpecs.set(pluginId, spec);
  if (
    existing !== undefined &&
    (existing.version !== spec.version ||
      existing.dir !== spec.dir ||
      existing.connectionString !== spec.connectionString)
  ) {
    void evictPluginThread(pluginId);
  }
};

export const clearActivePluginSpec = async (
  pluginId: string,
): Promise<void> => {
  activeSpecs.delete(pluginId);
  await evictPluginThread(pluginId);
};

export const hasActivePluginSpec = (pluginId: string): boolean =>
  activeSpecs.has(pluginId);

const spawnThread = (spec: {
  pluginId: string;
  version: string;
  dir: string;
  connectionString: string;
}): PluginThread => {
  const workerData: ThreadWorkerData = {
    pluginId: spec.pluginId,
    version: spec.version,
    serverEntryPath: path.join(spec.dir, "server.js"),
    connectionString: spec.connectionString,
  };

  const worker = new Worker(new URL("./thread-entry.js", import.meta.url), {
    workerData,
    env: {},
    resourceLimits: {
      maxOldGenerationSizeMb: 256,
      maxYoungGenerationSizeMb: 64,
    },
  });

  const entry: PluginThread = {
    ...spec,
    worker,
    pending: new Map(),
    dead: false,
  };

  const failAll = (reason: Error) => {
    if (entry.dead) {
      return;
    }
    entry.dead = true;
    if (threads.get(spec.pluginId) === entry) {
      threads.delete(spec.pluginId);
    }
    for (const [, call] of entry.pending) {
      clearTimeout(call.timer);
      call.reject(reason);
    }
    entry.pending.clear();
  };

  worker.on("message", (msg: WorkerResponse) => {
    const call = entry.pending.get(msg.id);
    if (call === undefined) {
      return;
    }
    entry.pending.delete(msg.id);
    clearTimeout(call.timer);
    if (msg.ok) {
      call.resolve(msg.result);
    } else {
      call.reject(new Error(msg.error));
    }
  });

  worker.on("error", (err) => {
    failAll(err instanceof Error ? err : new Error(String(err)));
  });

  worker.on("exit", (code) => {
    failAll(
      new Error(
        `Plugin worker "${spec.pluginId}" exited unexpectedly with code ${code}.`,
      ),
    );
  });

  return entry;
};

const getOrCreateThread = (pluginId: string): PluginThread => {
  const spec = activeSpecs.get(pluginId);
  if (spec === undefined) {
    throw new Error(`Plugin "${pluginId}" is not loaded in widget-worker.`);
  }
  const current = threads.get(pluginId);
  if (
    current !== undefined &&
    !current.dead &&
    current.version === spec.version &&
    current.dir === spec.dir &&
    current.connectionString === spec.connectionString
  ) {
    return current;
  }
  const created = spawnThread({ pluginId, ...spec });
  threads.set(pluginId, created);
  return created;
};

const callThread = <T>(
  entry: PluginThread,
  payload: WorkerPayload,
  timeoutMs: number,
  timeoutLabel: string,
): Promise<T> =>
  new Promise<T>((resolve, reject) => {
    const id = nextRequestId++;
    const timer = setTimeout(() => {
      entry.pending.delete(id);
      entry.dead = true;
      if (threads.get(entry.pluginId) === entry) {
        threads.delete(entry.pluginId);
      }
      // Terminate the hung/busy-looping V8 isolate immediately so a fresh one spawns next time.
      void entry.worker.terminate();
      for (const [, other] of entry.pending) {
        clearTimeout(other.timer);
        other.reject(
          new Error(
            `Plugin "${entry.pluginId}" worker restarted after another task timed out.`,
          ),
        );
      }
      entry.pending.clear();
      reject(new Error(`${timeoutLabel} timed out after ${timeoutMs}ms.`));
    }, timeoutMs);

    entry.pending.set(id, {
      resolve: resolve as (value: unknown) => void,
      reject,
      timer,
    });
    entry.worker.postMessage({ ...payload, id });
  });

/**
 * Runs a one-off call in a dedicated temporary thread (used during install,
 * upgrade, and uninstall before/after updating the active spec).
 */
export const runInDedicatedThread = async <T>(
  spec: {
    pluginId: string;
    version: string;
    dir: string;
    connectionString: string;
  },
  payload: WorkerPayload,
  timeoutMs: number,
  timeoutLabel: string,
): Promise<T> => {
  const thread = spawnThread(spec);
  try {
    return await callThread<T>(thread, payload, timeoutMs, timeoutLabel);
  } finally {
    await terminateThreadGracefully(thread);
  }
};

const terminateThreadGracefully = async (entry: PluginThread): Promise<void> => {
  if (entry.dead) {
    return;
  }
  entry.dead = true;
  try {
    await new Promise<void>((resolve) => {
      const killTimer = setTimeout(() => {
        void entry.worker.terminate().finally(() => resolve());
      }, 1_500);
      entry.worker.once("exit", () => {
        clearTimeout(killTimer);
        resolve();
      });
      entry.worker.postMessage({ id: nextRequestId++, kind: "shutdown" });
    });
  } catch {
    await entry.worker.terminate().catch(() => undefined);
  }
};

export const evictPluginThread = async (pluginId: string): Promise<void> => {
  const existing = threads.get(pluginId);
  if (existing === undefined) {
    return;
  }
  threads.delete(pluginId);
  for (const [, call] of existing.pending) {
    clearTimeout(call.timer);
    call.reject(new Error(`Plugin "${pluginId}" is being unloaded.`));
  }
  existing.pending.clear();
  await terminateThreadGracefully(existing);
};

export const shutdownAllPluginThreads = async (): Promise<void> => {
  const ids = [...threads.keys()];
  activeSpecs.clear();
  await Promise.all(ids.map((id) => evictPluginThread(id)));
};

export const inspectPluginInThread = (
  spec: {
    pluginId: string;
    version: string;
    dir: string;
    connectionString: string;
  },
  timeoutMs: number,
): Promise<InspectResult> =>
  runInDedicatedThread<InspectResult>(
    spec,
    { kind: "inspect" },
    timeoutMs,
    "Plugin load",
  );

export const runPluginHookInThread = async (
  spec: {
    pluginId: string;
    version: string;
    dir: string;
    connectionString: string;
  },
  hook: "onInstall" | "onUpgrade" | "onUninstall",
  timeoutMs: number,
  upgradeInfo?: UpgradeInfo,
): Promise<void> => {
  const apiAuth = await mintPluginApiAuth(spec.pluginId, timeoutMs);
  await runInDedicatedThread<void>(
    spec,
    { kind: "hook", hook, upgradeInfo, ...apiAuth },
    timeoutMs,
    hook,
  );
};

export const runWidgetComputeInThread = async (
  pluginId: string,
  typeId: string,
  config: JsonObject,
  timeoutMs: number,
  calculation: PluginCalculation,
): Promise<JsonObject | unknown[]> => {
  const apiAuth = await mintPluginApiAuth(pluginId, timeoutMs, calculation);
  const thread = getOrCreateThread(pluginId);
  return callThread<JsonObject | unknown[]>(
    thread,
    {
      kind: "compute",
      typeId,
      config,
      widgetId: calculation.widgetId,
      ...apiAuth,
    },
    timeoutMs,
    "Widget calculation",
  );
};
