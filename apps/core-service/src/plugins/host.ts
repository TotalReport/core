import { existsSync } from "node:fs";
import { readFile, readdir } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import {
  pluginSchemaName,
  type PluginManifest,
  type ServerPlugin,
} from "@total-report/plugin-api";
import { DashboardWidgetTypesDAO } from "../db/dashboard-widget-types.js";
import { DashboardWidgetsDAO } from "../db/dashboard-widgets.js";
import {
  PluginsDAO,
  type PluginEntity,
  type PluginState,
} from "../db/plugins.js";
import { ConflictError, NotFoundError } from "../errors/errors.js";
import { extractPluginPackage, removePluginCache } from "./cache.js";
import {
  applyPluginMigrations,
  dropPluginSchema,
  pluginSchemaExists,
} from "./database.js";
import { readPluginPackage, type PluginPackage } from "./package.js";
import {
  createHookContext,
  createLogger,
  getLoadedPlugin,
  importPluginModule,
  loadPlugin,
  setPluginApiBaseUrl,
  unloadPlugin,
  type LoadedPlugin,
} from "./runtime.js";
import { compareVersions, errorMessage, withTimeout } from "./version.js";

const HOOK_TIMEOUT_MS = 5 * 60_000;
const UNINSTALL_HOOK_ATTEMPTS = 3;
const WIDGET_DELETE_BATCH = 500;
const JOB_STATES: PluginState[] = ["installing", "upgrading", "uninstalling"];

const pluginsDao = () => new PluginsDAO();
const widgetTypesDao = () => new DashboardWidgetTypesDAO();
const widgetsDao = () => new DashboardWidgetsDAO();

/** Bundled default plugin zips by plugin id (highest version wins). */
const defaultPackages = new Map<string, Buffer>();

// ---------------------------------------------------------------------------
// Job queue: one job at a time, in request order. State lives in the
// `plugins` row, so jobs resume after a restart.
// ---------------------------------------------------------------------------

const queue: string[] = [];
let running: Promise<void> | undefined;

const enqueue = (pluginId: string) => {
  if (!queue.includes(pluginId)) {
    queue.push(pluginId);
  }
  if (running === undefined) {
    running = processQueue().finally(() => {
      running = undefined;
    });
  }
};

const processQueue = async () => {
  while (queue.length > 0) {
    const pluginId = queue.shift()!;
    try {
      await runJob(pluginId);
    } catch (error) {
      createLogger(pluginId).error("plugin job crashed", error);
    }
  }
};

/** Resolves when no job is queued or running. */
export const waitForPluginJobs = async (): Promise<void> => {
  while (running !== undefined) {
    await running;
  }
};

const runJob = async (pluginId: string) => {
  const row = await pluginsDao().findById(pluginId);
  switch (row?.state) {
    case "installing":
      return runInstall(row);
    case "upgrading":
      return runUpgrade(row);
    case "uninstalling":
      return runUninstall(row);
    default:
      return;
  }
};

// ---------------------------------------------------------------------------
// Jobs
// ---------------------------------------------------------------------------

const openPackage = async (pluginId: string, version: string) => {
  const archive = await pluginsDao().readArchive(pluginId, version);
  if (archive === undefined) {
    throw new Error(`Package ${pluginId}@${version} is missing.`);
  }
  const pkg = readPluginPackage(new Uint8Array(archive));
  return { pkg, dir: await extractPluginPackage(pkg) };
};

const load = async (pkg: PluginPackage, dir: string) => {
  const entry = await loadPlugin({
    manifest: pkg.manifest,
    dir,
    hasUi: pkg.hasUi,
  });
  try {
    await widgetTypesDao().upsertForPlugin(
      pkg.manifest.id,
      [...entry.widgetTypes.values()].map((definition) => ({
        id: definition.id,
        title: definition.title,
        configSchema: definition.configSchema,
        dataSchema: definition.dataSchema,
      })),
    );
  } catch (error) {
    await unloadPlugin(pkg.manifest.id);
    throw error;
  }
  return entry;
};

const manifestColumns = (manifest: PluginManifest) => ({
  name: manifest.name,
  version: manifest.version,
  apiVersion: manifest.apiVersion,
  description: manifest.description ?? null,
});

const runInstall = async (row: PluginEntity) => {
  const version = row.targetVersion ?? row.version;
  const logger = createLogger(row.id);
  const schema = pluginSchemaName(row.id);
  // A retry after a failed start must keep the data of the earlier install.
  const schemaExisted = await pluginSchemaExists(schema);
  try {
    const { pkg, dir } = await openPackage(row.id, version);
    await applyPluginMigrations(schema, pkg.migrations);
    const entry = await load(pkg, dir);
    try {
      if (entry.plugin.onInstall !== undefined) {
        await withTimeout(
          entry.plugin.onInstall(createHookContext(pkg.manifest)),
          HOOK_TIMEOUT_MS,
          "onInstall",
        );
      }
    } catch (error) {
      await unloadPlugin(row.id);
      throw error;
    }
    await pluginsDao().update(row.id, {
      ...manifestColumns(pkg.manifest),
      state: "installed",
      error: null,
      targetVersion: null,
      installedTimestamp: new Date(),
    });
    await pluginsDao().deleteArchivesExcept(row.id, version);
    logger.info(`installed ${version}`);
  } catch (error) {
    logger.error(`install of ${version} failed`, error);
    await unloadPlugin(row.id);
    if (!schemaExisted) {
      await dropPluginSchema(schema).catch((dropError) =>
        logger.error("dropping the plugin schema failed", dropError),
      );
    }
    await pluginsDao().update(row.id, {
      state: "failed",
      error: errorMessage(error),
      targetVersion: version,
    });
  }
};

const runUpgrade = async (row: PluginEntity) => {
  const fromVersion = row.version;
  const toVersion = row.targetVersion;
  const logger = createLogger(row.id);
  if (toVersion === null) {
    await pluginsDao().update(row.id, { state: "installed" });
    return;
  }

  try {
    const { pkg, dir } = await openPackage(row.id, toVersion);
    const previousTypes = await widgetTypesDao().findByPluginId(row.id);
    await unloadPlugin(row.id);
    await applyPluginMigrations(pluginSchemaName(row.id), pkg.migrations);
    const entry = await load(pkg, dir);
    try {
      await deleteDroppedWidgetTypes(entry, previousTypes.map((type) => type.id));
      if (entry.plugin.onUpgrade !== undefined) {
        await withTimeout(
          entry.plugin.onUpgrade(createHookContext(pkg.manifest), {
            fromVersion,
            toVersion,
          }),
          HOOK_TIMEOUT_MS,
          "onUpgrade",
        );
      }
    } catch (error) {
      await unloadPlugin(row.id);
      throw error;
    }
    await pluginsDao().update(row.id, {
      ...manifestColumns(pkg.manifest),
      state: "installed",
      error: null,
      targetVersion: null,
    });
    await pluginsDao().deleteArchivesExcept(row.id, toVersion);
    logger.info(`upgraded ${fromVersion} -> ${toVersion}`);
  } catch (error) {
    logger.error(`upgrade to ${toVersion} failed`, error);
    let reloadError: unknown;
    if (getLoadedPlugin(row.id) === undefined) {
      try {
        const { pkg, dir } = await openPackage(row.id, fromVersion);
        await load(pkg, dir);
      } catch (failure) {
        reloadError = failure;
        logger.error(`reloading ${fromVersion} failed`, failure);
      }
    }
    await pluginsDao().update(row.id, {
      state: reloadError === undefined ? "installed" : "failed",
      error:
        `Upgrade to ${toVersion} failed: ${errorMessage(error)}` +
        (reloadError === undefined
          ? ""
          : ` Reloading ${fromVersion} failed: ${errorMessage(reloadError)}`),
      targetVersion: null,
    });
    await pluginsDao().deleteArchivesExcept(row.id, fromVersion);
  }
};

/** Widget types the new version no longer registers. Fails if any is in use. */
const deleteDroppedWidgetTypes = async (
  entry: LoadedPlugin,
  previousTypeIds: string[],
) => {
  const dropped = previousTypeIds.filter((id) => !entry.widgetTypes.has(id));
  if (dropped.length === 0) {
    return;
  }
  const inUse = await widgetsDao().countByTypeIdsPerDashboard(dropped);
  if (inUse.length > 0) {
    const total = inUse.reduce((sum, item) => sum + item.widgetCount, 0);
    throw new Error(
      `The new version drops widget types still used by ${total} widget(s): ${dropped.join(", ")}. Delete those widgets first.`,
    );
  }
  await widgetTypesDao().deleteByIds(dropped);
};

const runUninstall = async (row: PluginEntity) => {
  const logger = createLogger(row.id);
  try {
    await unloadPlugin(row.id);

    const typeIds = (await widgetTypesDao().findByPluginId(row.id)).map(
      (type) => type.id,
    );
    while (
      (await widgetsDao().deleteBatchByTypeIds(typeIds, WIDGET_DELETE_BATCH)) ===
      WIDGET_DELETE_BATCH
    ) {
      // Small batches keep locks short on large installations.
    }
    await widgetTypesDao().deleteByIds(typeIds);

    await runUninstallHook(row);
    await dropPluginSchema(pluginSchemaName(row.id));
    await removePluginCache(row.id);

    if (row.source === "default") {
      await pluginsDao().deleteArchives(row.id);
      await pluginsDao().update(row.id, {
        state: "uninstalled",
        error: null,
        targetVersion: null,
      });
    } else {
      await pluginsDao().deleteById(row.id);
    }
    logger.info("uninstalled");
  } catch (error) {
    logger.error("uninstall failed", error);
    await pluginsDao().update(row.id, {
      state: "failed",
      error: `Uninstall failed: ${errorMessage(error)}`,
    });
  }
};

const runUninstallHook = async (row: PluginEntity) => {
  const logger = createLogger(row.id);
  let manifest: PluginManifest;
  let plugin: ServerPlugin;
  try {
    const { pkg, dir } = await openPackage(row.id, row.version);
    manifest = pkg.manifest;
    plugin = await importPluginModule(dir);
  } catch (error) {
    logger.warn("skipping onUninstall: the package cannot be opened", error);
    return;
  }
  if (plugin.onUninstall === undefined) {
    return;
  }
  for (let attempt = 1; attempt <= UNINSTALL_HOOK_ATTEMPTS; attempt++) {
    try {
      await withTimeout(
        plugin.onUninstall(createHookContext(manifest)),
        HOOK_TIMEOUT_MS,
        "onUninstall",
      );
      return;
    } catch (error) {
      logger.warn(
        `onUninstall failed (attempt ${attempt}/${UNINSTALL_HOOK_ATTEMPTS})`,
        error,
      );
    }
  }
  logger.error("onUninstall kept failing; uninstalling anyway");
};

// ---------------------------------------------------------------------------
// Operations requested through the API
// ---------------------------------------------------------------------------

const assertNoJob = (row: PluginEntity) => {
  if (JOB_STATES.includes(row.state)) {
    throw new ConflictError(
      `Plugin "${row.id}" is ${row.state}. Wait until the current job finishes.`,
    );
  }
};

/** Stores an uploaded package and queues its install or upgrade. */
export const submitPluginPackage = async (
  zip: Buffer,
): Promise<PluginEntity> => {
  const pkg = readPluginPackage(new Uint8Array(zip));
  const { manifest } = pkg;
  const dao = pluginsDao();
  const row = await dao.findById(manifest.id);
  const now = new Date();

  if (row === undefined) {
    const created = await dao.insert({
      id: manifest.id,
      ...manifestColumns(manifest),
      source: "uploaded",
      state: "installing",
      targetVersion: manifest.version,
      installedTimestamp: now,
      updatedTimestamp: now,
      jobRequestedTimestamp: now,
    });
    await dao.saveArchive(manifest.id, manifest.version, zip);
    enqueue(manifest.id);
    return created;
  }

  assertNoJob(row);

  if (row.state === "installed") {
    if (compareVersions(manifest.version, row.version) <= 0) {
      throw new ConflictError(
        `Plugin "${row.id}" ${row.version} is installed. Upload a newer version to upgrade.`,
      );
    }
    await dao.saveArchive(manifest.id, manifest.version, zip);
    const updated = await dao.transition(row.id, ["installed"], "upgrading", {
      targetVersion: manifest.version,
      error: null,
      jobRequestedTimestamp: now,
    });
    if (updated === undefined) {
      throw new ConflictError(`Plugin "${row.id}" changed state; try again.`);
    }
    enqueue(row.id);
    return updated;
  }

  // failed or uninstalled: install this package from scratch.
  await dao.saveArchive(manifest.id, manifest.version, zip);
  const updated = await dao.transition(
    row.id,
    ["failed", "uninstalled"],
    "installing",
    {
      ...manifestColumns(manifest),
      targetVersion: manifest.version,
      error: null,
      jobRequestedTimestamp: now,
    },
  );
  if (updated === undefined) {
    throw new ConflictError(`Plugin "${row.id}" changed state; try again.`);
  }
  enqueue(row.id);
  return updated;
};

/** Retries a failed install, or reinstalls an uninstalled default plugin. */
export const requestPluginInstall = async (
  pluginId: string,
): Promise<PluginEntity> => {
  const dao = pluginsDao();
  const row = await dao.findById(pluginId);
  if (row === undefined) {
    throw new NotFoundError(`Plugin "${pluginId}" is not found.`);
  }
  assertNoJob(row);
  const now = new Date();

  if (row.state === "uninstalled") {
    const zip = defaultPackages.get(pluginId);
    if (zip === undefined) {
      throw new ConflictError(
        `The bundled package of "${pluginId}" is not available. Upload the plugin instead.`,
      );
    }
    return submitPluginPackage(zip);
  }

  if (row.state !== "failed") {
    throw new ConflictError(`Plugin "${pluginId}" is already installed.`);
  }
  const version = row.targetVersion ?? row.version;
  if ((await dao.readArchive(pluginId, version)) === undefined) {
    const zip = defaultPackages.get(pluginId);
    if (zip === undefined) {
      throw new ConflictError(
        `The package of "${pluginId}" is missing. Upload the plugin again.`,
      );
    }
    return submitPluginPackage(zip);
  }
  const updated = await dao.transition(pluginId, ["failed"], "installing", {
    targetVersion: version,
    error: null,
    jobRequestedTimestamp: now,
  });
  if (updated === undefined) {
    throw new ConflictError(`Plugin "${pluginId}" changed state; try again.`);
  }
  enqueue(pluginId);
  return updated;
};

/**
 * Queues the uninstall. Widget types stop being available right away, so
 * no new widgets are created while the job deletes the existing ones.
 */
export const requestPluginUninstall = async (
  pluginId: string,
): Promise<PluginEntity> => {
  const dao = pluginsDao();
  const row = await dao.findById(pluginId);
  if (row === undefined) {
    throw new NotFoundError(`Plugin "${pluginId}" is not found.`);
  }
  assertNoJob(row);
  if (row.state === "uninstalled") {
    throw new ConflictError(`Plugin "${pluginId}" is already uninstalled.`);
  }
  const updated = await dao.transition(
    pluginId,
    ["installed", "failed"],
    "uninstalling",
    { jobRequestedTimestamp: new Date() },
  );
  if (updated === undefined) {
    throw new ConflictError(`Plugin "${pluginId}" changed state; try again.`);
  }
  await unloadPlugin(pluginId);
  enqueue(pluginId);
  return updated;
};

export const readUninstallImpact = async (pluginId: string) => {
  const row = await pluginsDao().findById(pluginId);
  if (row === undefined) {
    throw new NotFoundError(`Plugin "${pluginId}" is not found.`);
  }
  const widgetTypes = await widgetTypesDao().findByPluginId(pluginId);
  const dashboards = await widgetsDao().countByTypeIdsPerDashboard(
    widgetTypes.map((type) => type.id),
  );
  return {
    widgetTypes: widgetTypes.map((type) => ({ id: type.id, title: type.title })),
    dashboards,
    widgetCount: dashboards.reduce((sum, item) => sum + item.widgetCount, 0),
  };
};

// ---------------------------------------------------------------------------
// Startup
// ---------------------------------------------------------------------------

/**
 * Loads installed plugins, installs or upgrades bundled defaults, resumes
 * interrupted jobs, and waits for those jobs to finish.
 */
export const startPluginHost = async (options: {
  apiBaseUrl: string;
}): Promise<void> => {
  setPluginApiBaseUrl(options.apiBaseUrl);
  const dao = pluginsDao();

  for (const row of await dao.findByStates(["installed", "upgrading"])) {
    try {
      const { pkg, dir } = await openPackage(row.id, row.version);
      await load(pkg, dir);
    } catch (error) {
      createLogger(row.id).error(`loading ${row.version} failed`, error);
      await dao.update(row.id, {
        state: "failed",
        error: `Loading ${row.version} failed: ${errorMessage(error)}`,
        targetVersion: row.version,
      });
    }
  }

  await bootstrapDefaultPlugins();

  for (const row of await dao.findByStates(JOB_STATES)) {
    enqueue(row.id);
  }
  await waitForPluginJobs();
};

/** Without `PLUGINS_DEFAULT_DIR`, falls back to the monorepo `plugins/` folder (dev). */
const defaultPluginsDir = (): string =>
  process.env["PLUGINS_DEFAULT_DIR"] ||
  fileURLToPath(new URL("../../../../plugins", import.meta.url));

const bootstrapDefaultPlugins = async () => {
  const dir = defaultPluginsDir();
  if (!existsSync(dir)) {
    return;
  }
  const bundled = new Map<string, { manifest: PluginManifest; zip: Buffer }>();
  for (const file of await findZipFiles(path.resolve(dir), 3)) {
    try {
      const zip = await readFile(file);
      const { manifest } = readPluginPackage(new Uint8Array(zip));
      const current = bundled.get(manifest.id);
      if (
        current === undefined ||
        compareVersions(manifest.version, current.manifest.version) > 0
      ) {
        bundled.set(manifest.id, { manifest, zip });
      }
    } catch (error) {
      console.error(`Skipping default plugin package ${file}:`, error);
    }
  }

  const dao = pluginsDao();
  for (const [id, { manifest, zip }] of bundled) {
    defaultPackages.set(id, zip);
    const row = await dao.findById(id);
    const now = new Date();
    if (row === undefined) {
      await dao.insert({
        id,
        ...manifestColumns(manifest),
        source: "default",
        state: "installing",
        targetVersion: manifest.version,
        installedTimestamp: now,
        updatedTimestamp: now,
        jobRequestedTimestamp: now,
      });
      await dao.saveArchive(id, manifest.version, zip);
      continue;
    }
    if (
      row.source === "default" &&
      row.state === "installed" &&
      compareVersions(manifest.version, row.version) > 0
    ) {
      await dao.saveArchive(id, manifest.version, zip);
      await dao.transition(id, ["installed"], "upgrading", {
        targetVersion: manifest.version,
        jobRequestedTimestamp: now,
      });
    }
  }
};

const findZipFiles = async (dir: string, depth: number): Promise<string[]> => {
  const found: string[] = [];
  for (const entry of await readdir(dir, { withFileTypes: true })) {
    const absolute = path.join(dir, entry.name);
    if (entry.isFile() && entry.name.endsWith(".zip")) {
      found.push(absolute);
    } else if (
      entry.isDirectory() &&
      depth > 0 &&
      entry.name !== "node_modules" &&
      !entry.name.startsWith(".")
    ) {
      found.push(...(await findZipFiles(absolute, depth - 1)));
    }
  }
  return found;
};
