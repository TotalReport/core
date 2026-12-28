import type { PluginManifest } from "@total-report/widget-plugin-api";
import { DashboardWidgetTypesDAO } from "../db/dashboard-widget-types.js";
import { DashboardWidgetsDAO } from "../db/dashboard-widgets.js";
import {
  PluginsDAO,
  type PluginEntity,
  type PluginState,
} from "../db/plugins.js";
import { ConflictError, NotFoundError } from "../errors/errors.js";
import {
  cachedUiDirPath,
  extractPluginUi,
  isUiCached,
  removePluginCache,
} from "./cache.js";
import { readPluginPackage } from "./package.js";
import { compareVersions } from "./version.js";

const JOB_STATES: PluginState[] = ["installing", "upgrading", "uninstalling"];

const pluginsDao = () => new PluginsDAO();
const widgetTypesDao = () => new DashboardWidgetTypesDAO();
const widgetsDao = () => new DashboardWidgetsDAO();

const manifestColumns = (manifest: PluginManifest) => ({
  name: manifest.name,
  version: manifest.version,
  apiVersion: manifest.apiVersion,
  description: manifest.description ?? null,
});

const assertNoJob = (row: PluginEntity) => {
  if (JOB_STATES.includes(row.state)) {
    throw new ConflictError(
      `Plugin "${row.id}" is ${row.state}. Wait until the current job finishes.`,
    );
  }
};

/**
 * Validates and stores an uploaded plugin zip, then marks the plugin row so
 * `widget-worker` installs or upgrades it via DB notification.
 */
export const submitPluginPackage = async (
  zip: Buffer,
  userId: number,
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
      hasUi: false,
      source: "uploaded",
      state: "installing",
      createdTimestamp: now,
      createdByUserId: userId,
      updatedByUserId: userId,
      targetVersion: manifest.version,
      installedTimestamp: now,
      updatedTimestamp: now,
      jobRequestedTimestamp: now,
    });
    await dao.saveArchive(manifest.id, manifest.version, zip);
    await dao.notifyJobRequested();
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
      updatedByUserId: userId,
      error: null,
      jobRequestedTimestamp: now,
    });
    if (updated === undefined) {
      throw new ConflictError(`Plugin "${row.id}" changed state; try again.`);
    }
    await dao.notifyJobRequested();
    return updated;
  }

  // failed or uninstalled: install this package from scratch.
  await removePluginCache(row.id).catch(() => undefined);
  await dao.saveArchive(manifest.id, manifest.version, zip);
  const updated = await dao.transition(
    row.id,
    ["failed", "uninstalled"],
    "installing",
    {
      ...manifestColumns(manifest),
      hasUi: false,
      updatedByUserId: userId,
      targetVersion: manifest.version,
      error: null,
      jobRequestedTimestamp: now,
    },
  );
  if (updated === undefined) {
    throw new ConflictError(`Plugin "${row.id}" changed state; try again.`);
  }
  await dao.notifyJobRequested();
  return updated;
};

/** Retries a failed install, or reinstalls an uninstalled default plugin. */
export const requestPluginInstall = async (
  pluginId: string,
  userId: number,
): Promise<PluginEntity> => {
  const dao = pluginsDao();
  const row = await dao.findById(pluginId);
  if (row === undefined) {
    throw new NotFoundError(`Plugin "${pluginId}" is not found.`);
  }
  assertNoJob(row);
  if (row.state !== "failed" && row.state !== "uninstalled") {
    throw new ConflictError(`Plugin "${pluginId}" is already installed.`);
  }

  const version = row.targetVersion ?? row.version;
  if ((await dao.readArchive(pluginId, version)) === undefined) {
    throw new ConflictError(
      `The package of "${pluginId}" is missing. Upload the plugin again.`,
    );
  }

  const updated = await dao.transition(
    pluginId,
    ["failed", "uninstalled"],
    "installing",
    {
      targetVersion: version,
      updatedByUserId: userId,
      error: null,
      jobRequestedTimestamp: new Date(),
    },
  );
  if (updated === undefined) {
    throw new ConflictError(`Plugin "${pluginId}" changed state; try again.`);
  }
  await dao.notifyJobRequested();
  return updated;
};

/**
 * Transitions the plugin to `uninstalling`. Widget types stop being available
 * immediately while `widget-worker` removes widgets, schema, and role.
 */
export const requestPluginUninstall = async (
  pluginId: string,
  userId: number,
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
    {
      hasUi: false,
      updatedByUserId: userId,
      jobRequestedTimestamp: new Date(),
    },
  );
  if (updated === undefined) {
    throw new ConflictError(`Plugin "${pluginId}" changed state; try again.`);
  }
  await dao.notifyJobRequested();
  await removePluginCache(pluginId).catch(() => undefined);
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
    widgetTypes: widgetTypes.map((type) => ({
      id: type.id,
      title: type.title,
    })),
    dashboards,
    widgetCount: dashboards.reduce((sum, item) => sum + item.widgetCount, 0),
  };
};

/**
 * Resolves the extracted `ui/` directory for an active plugin version,
 * extracting from `core.plugin_archives` on cache miss.
 */
export const resolvePluginUiDir = async (
  pluginId: string,
  version: string,
): Promise<string | undefined> => {
  const dao = pluginsDao();
  const row = await dao.findById(pluginId);
  if (
    row === undefined ||
    !row.hasUi ||
    row.version !== version ||
    (row.state !== "installed" && row.state !== "upgrading")
  ) {
    return undefined;
  }

  if (isUiCached(pluginId, version)) {
    return cachedUiDirPath(pluginId, version);
  }

  const archive = await dao.readArchive(pluginId, version);
  if (archive === undefined) {
    return undefined;
  }
  const pkg = readPluginPackage(new Uint8Array(archive));
  if (!pkg.hasUi) {
    return undefined;
  }
  return await extractPluginUi(pkg);
};
