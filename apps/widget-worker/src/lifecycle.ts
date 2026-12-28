import { existsSync } from "node:fs";
import { readFile, readdir } from "node:fs/promises";
import path from "node:path";
import {
  dashboardWidgets,
  dashboardWidgetTypes,
  dashboards,
  pluginArchives,
  plugins,
} from "@total-report/core-schema/schema";
import {
  pluginSchemaName,
  type PluginManifest,
} from "@total-report/widget-plugin-api";
import { and, asc, eq, inArray, ne, sql } from "drizzle-orm";
import { defaultPluginsDir, pluginHookTimeoutMs } from "./config.js";
import { db } from "./db.js";
import {
  compareVersions,
  errorMessage,
  extractPluginPackage,
  readPluginPackage,
  removePluginCache,
  type PluginPackage,
} from "./package.js";
import {
  applyPluginMigrations,
  dropPluginRoleAndSchema,
  ensurePluginRoleAndSchema,
  schemaExists,
} from "./plugin-roles.js";
import {
  deactivatePluginUser,
  ensurePluginUser,
} from "./plugin-users.js";
import {
  clearActivePluginSpec,
  evictPluginThread,
  hasActivePluginSpec,
  inspectPluginInThread,
  runPluginHookInThread,
  setActivePluginSpec,
  type InspectedWidgetType,
} from "./thread-pool.js";

const LOAD_TIMEOUT_MS = 30_000;
const UNINSTALL_HOOK_ATTEMPTS = 3;
const WIDGET_DELETE_BATCH = 500;

type PluginRow = typeof plugins.$inferSelect;
type PluginState = PluginRow["state"];

const JOB_STATES: PluginState[] = ["installing", "upgrading", "uninstalling"];

const log = (pluginId: string, message: string, details?: unknown) => {
  if (details === undefined) {
    console.info(`[widget-worker:${pluginId}] ${message}`);
  } else {
    console.info(`[widget-worker:${pluginId}] ${message}`, details);
  }
};

const logError = (pluginId: string, message: string, error?: unknown) => {
  console.error(`[widget-worker:${pluginId}] ${message}`, error);
};

const manifestColumns = (manifest: PluginManifest) => ({
  name: manifest.name,
  version: manifest.version,
  apiVersion: manifest.apiVersion,
  description: manifest.description ?? null,
});

const readArchive = async (
  pluginId: string,
  version: string,
): Promise<Buffer | undefined> => {
  const rows = await db
    .select({ archive: pluginArchives.archive })
    .from(pluginArchives)
    .where(
      and(
        eq(pluginArchives.pluginId, pluginId),
        eq(pluginArchives.version, version),
      ),
    )
    .limit(1);
  return rows[0]?.archive;
};

const saveArchive = async (
  pluginId: string,
  version: string,
  archive: Buffer,
): Promise<void> => {
  await db
    .insert(pluginArchives)
    .values({ pluginId, version, archive, createdTimestamp: new Date() })
    .onConflictDoUpdate({
      target: [pluginArchives.pluginId, pluginArchives.version],
      set: { archive, createdTimestamp: new Date() },
    });
};

const deleteArchivesExcept = async (
  pluginId: string,
  version: string,
): Promise<void> => {
  await db
    .delete(pluginArchives)
    .where(
      and(
        eq(pluginArchives.pluginId, pluginId),
        ne(pluginArchives.version, version),
      ),
    );
};

const openPackageFromDb = async (
  pluginId: string,
  version: string,
): Promise<{ pkg: PluginPackage; dir: string }> => {
  const archive = await readArchive(pluginId, version);
  if (archive === undefined) {
    throw new Error(`Package ${pluginId}@${version} is missing.`);
  }
  const pkg = readPluginPackage(new Uint8Array(archive));
  const dir = await extractPluginPackage(pkg);
  return { pkg, dir };
};

const upsertWidgetTypes = async (
  pluginId: string,
  definitions: InspectedWidgetType[],
): Promise<void> => {
  await db.transaction(async (tx) => {
    for (const definition of definitions) {
      const existing = await tx
        .select()
        .from(dashboardWidgetTypes)
        .where(eq(dashboardWidgetTypes.id, definition.id))
        .limit(1);
      const owner = existing[0]?.pluginId;
      if (owner !== undefined && owner !== null && owner !== pluginId) {
        throw new Error(
          `Widget type "${definition.id}" is already owned by plugin "${owner}".`,
        );
      }
      await tx
        .insert(dashboardWidgetTypes)
        .values({
          id: definition.id,
          pluginId,
          title: definition.title,
          configSchema: definition.configSchema,
          dataSchema: definition.dataSchema,
          createdTimestamp: new Date(),
        })
        .onConflictDoUpdate({
          target: dashboardWidgetTypes.id,
          set: {
            pluginId: sql`excluded.plugin_id`,
            title: sql`excluded.title`,
            configSchema: sql`excluded.config_schema`,
            dataSchema: sql`excluded.data_schema`,
          },
        });
    }
  });
};

const countWidgetsByTypeIds = async (typeIds: string[]): Promise<number> => {
  if (typeIds.length === 0) {
    return 0;
  }
  const rows = await db
    .select({ id: dashboardWidgets.id })
    .from(dashboardWidgets)
    .where(inArray(dashboardWidgets.typeId, typeIds));
  return rows.length;
};

const deleteWidgetsBatchByTypeIds = async (
  typeIds: string[],
  limit: number,
  updatedByUserId: number | null,
): Promise<number> => {
  if (typeIds.length === 0) {
    return 0;
  }
  return await db.transaction(async (tx) => {
    const batch = await tx
      .select({
        id: dashboardWidgets.id,
        dashboardId: dashboardWidgets.dashboardId,
      })
      .from(dashboardWidgets)
      .where(inArray(dashboardWidgets.typeId, typeIds))
      .limit(limit);
    if (batch.length === 0) {
      return 0;
    }
    await tx.delete(dashboardWidgets).where(
      inArray(
        dashboardWidgets.id,
        batch.map((row) => row.id),
      ),
    );
    const dashboardIds = [...new Set(batch.map((row) => row.dashboardId))];
    await tx
      .update(dashboards)
      .set({ updatedTimestamp: new Date(), updatedByUserId })
      .where(inArray(dashboards.id, dashboardIds));
    return batch.length;
  });
};

const runInstall = async (row: PluginRow): Promise<void> => {
  const version = row.targetVersion ?? row.version;
  let schemaExisted = true;

  try {
    await ensurePluginUser(row.id);
    const ensured = await ensurePluginRoleAndSchema(row.id);
    schemaExisted = ensured.schemaExisted;
    const { schema, connectionString } = ensured;
    const { pkg, dir } = await openPackageFromDb(row.id, version);
    await applyPluginMigrations(connectionString, schema, pkg.migrations);
    const inspected = await inspectPluginInThread(
      { pluginId: row.id, version, dir, connectionString },
      LOAD_TIMEOUT_MS,
    );
    await upsertWidgetTypes(row.id, inspected.widgetTypes);

    if (inspected.hooks.onInstall) {
      await runPluginHookInThread(
        { pluginId: row.id, version, dir, connectionString },
        "onInstall",
        pluginHookTimeoutMs(),
      );
    }

    setActivePluginSpec(row.id, { version, dir, connectionString });
    const now = new Date();
    await db
      .update(plugins)
      .set({
        ...manifestColumns(pkg.manifest),
        hasUi: pkg.hasUi,
        state: "installed",
        error: null,
        targetVersion: null,
        installedTimestamp: now,
        updatedTimestamp: now,
      })
      .where(eq(plugins.id, row.id));
    await deleteArchivesExcept(row.id, version);
    log(row.id, `installed ${version}`);
  } catch (error) {
    logError(row.id, `install of ${version} failed`, error);
    await clearActivePluginSpec(row.id);
    if (!schemaExisted) {
      await db
        .delete(dashboardWidgetTypes)
        .where(eq(dashboardWidgetTypes.pluginId, row.id))
        .catch(() => undefined);
      await dropPluginRoleAndSchema(row.id).catch((dropError) =>
        logError(row.id, "dropping plugin schema/role failed", dropError),
      );
    }
    await db
      .update(plugins)
      .set({
        state: "failed",
        hasUi: false,
        error: errorMessage(error),
        targetVersion: version,
        updatedTimestamp: new Date(),
      })
      .where(eq(plugins.id, row.id));
    await deactivatePluginUser(row.id).catch((deactivateError) =>
      logError(row.id, "deactivating plugin user failed", deactivateError),
    );
  }
};

const runUpgrade = async (row: PluginRow): Promise<void> => {
  const fromVersion = row.version;
  const toVersion = row.targetVersion;
  if (!toVersion) {
    await db
      .update(plugins)
      .set({ state: "installed", updatedTimestamp: new Date() })
      .where(eq(plugins.id, row.id));
    return;
  }

  await ensurePluginUser(row.id);
  await evictPluginThread(row.id);
  const { schema, connectionString } = await ensurePluginRoleAndSchema(row.id);
  const previousTypes = await db
    .select({ id: dashboardWidgetTypes.id })
    .from(dashboardWidgetTypes)
    .where(eq(dashboardWidgetTypes.pluginId, row.id));
  const previousTypeIds = previousTypes.map((item) => item.id);

  try {
    const { pkg, dir } = await openPackageFromDb(row.id, toVersion);
    await applyPluginMigrations(connectionString, schema, pkg.migrations);
    const inspected = await inspectPluginInThread(
      { pluginId: row.id, version: toVersion, dir, connectionString },
      LOAD_TIMEOUT_MS,
    );

    const nextIds = new Set(inspected.widgetTypes.map((item) => item.id));
    const dropped = previousTypeIds.filter((id) => !nextIds.has(id));
    if (dropped.length > 0) {
      const inUseCount = await countWidgetsByTypeIds(dropped);
      if (inUseCount > 0) {
        throw new Error(
          `The new version drops widget types still used by ${inUseCount} widget(s): ${dropped.join(", ")}. Delete those widgets first.`,
        );
      }
    }

    await upsertWidgetTypes(row.id, inspected.widgetTypes);
    if (dropped.length > 0) {
      await db
        .delete(dashboardWidgetTypes)
        .where(inArray(dashboardWidgetTypes.id, dropped));
    }

    if (inspected.hooks.onUpgrade) {
      await runPluginHookInThread(
        { pluginId: row.id, version: toVersion, dir, connectionString },
        "onUpgrade",
        pluginHookTimeoutMs(),
        { fromVersion, toVersion },
      );
    }

    setActivePluginSpec(row.id, { version: toVersion, dir, connectionString });
    await db
      .update(plugins)
      .set({
        ...manifestColumns(pkg.manifest),
        hasUi: pkg.hasUi,
        state: "installed",
        error: null,
        targetVersion: null,
        updatedTimestamp: new Date(),
      })
      .where(eq(plugins.id, row.id));
    await deleteArchivesExcept(row.id, toVersion);
    log(row.id, `upgraded ${fromVersion} -> ${toVersion}`);
  } catch (error) {
    logError(row.id, `upgrade to ${toVersion} failed`, error);
    let reloadError: unknown;
    if (!hasActivePluginSpec(row.id)) {
      try {
        const { pkg: prevPkg, dir: prevDir } = await openPackageFromDb(
          row.id,
          fromVersion,
        );
        const prevInspected = await inspectPluginInThread(
          {
            pluginId: row.id,
            version: fromVersion,
            dir: prevDir,
            connectionString,
          },
          LOAD_TIMEOUT_MS,
        );
        await upsertWidgetTypes(row.id, prevInspected.widgetTypes);
        setActivePluginSpec(row.id, {
          version: fromVersion,
          dir: prevDir,
          connectionString,
        });
        void prevPkg;
      } catch (failure) {
        reloadError = failure;
        logError(row.id, `reloading ${fromVersion} failed`, failure);
      }
    }
    await db
      .update(plugins)
      .set({
        state: reloadError === undefined ? "installed" : "failed",
        error:
          `Upgrade to ${toVersion} failed: ${errorMessage(error)}` +
          (reloadError === undefined
            ? ""
            : ` Reloading ${fromVersion} failed: ${errorMessage(reloadError)}`),
        targetVersion: null,
        updatedTimestamp: new Date(),
      })
      .where(eq(plugins.id, row.id));
    await deleteArchivesExcept(row.id, fromVersion);
  }
};

const runUninstall = async (row: PluginRow): Promise<void> => {
  try {
    await ensurePluginUser(row.id);
    await clearActivePluginSpec(row.id);

    const types = await db
      .select({ id: dashboardWidgetTypes.id })
      .from(dashboardWidgetTypes)
      .where(eq(dashboardWidgetTypes.pluginId, row.id));
    const typeIds = types.map((item) => item.id);

    while (
      (await deleteWidgetsBatchByTypeIds(
        typeIds,
        WIDGET_DELETE_BATCH,
        row.updatedByUserId,
      )) ===
      WIDGET_DELETE_BATCH
    ) {
      // Keep write locks short.
    }
    if (typeIds.length > 0) {
      await db
        .delete(dashboardWidgetTypes)
        .where(inArray(dashboardWidgetTypes.id, typeIds));
    }

    await runUninstallHookBestEffort(row);
    await dropPluginRoleAndSchema(row.id);
    await removePluginCache(row.id);
    await deactivatePluginUser(row.id);

    if (row.source === "default") {
      // Keep the bundled archive in plugin_archives so core-service can reinstall without filesystem access.
      await deleteArchivesExcept(row.id, row.version);
      await db
        .update(plugins)
        .set({
          state: "uninstalled",
          hasUi: false,
          error: null,
          targetVersion: null,
          updatedTimestamp: new Date(),
        })
        .where(eq(plugins.id, row.id));
    } else {
      await db.delete(plugins).where(eq(plugins.id, row.id));
    }
    log(row.id, "uninstalled");
  } catch (error) {
    logError(row.id, "uninstall failed", error);
    await db
      .update(plugins)
      .set({
        state: "failed",
        hasUi: false,
        error: `Uninstall failed: ${errorMessage(error)}`,
        updatedTimestamp: new Date(),
      })
      .where(eq(plugins.id, row.id));
  }
};

const runUninstallHookBestEffort = async (row: PluginRow): Promise<void> => {
  const schema = pluginSchemaName(row.id);
  if (!(await schemaExists(schema))) {
    return;
  }
  let dir: string;
  let connectionString: string;
  let hasHook = false;
  try {
    const opened = await openPackageFromDb(row.id, row.version);
    dir = opened.dir;
    const ensured = await ensurePluginRoleAndSchema(row.id);
    connectionString = ensured.connectionString;
    const inspected = await inspectPluginInThread(
      { pluginId: row.id, version: row.version, dir, connectionString },
      LOAD_TIMEOUT_MS,
    );
    hasHook = inspected.hooks.onUninstall;
  } catch (error) {
    logError(row.id, "skipping onUninstall: package could not be loaded", error);
    return;
  }
  if (!hasHook) {
    return;
  }
  for (let attempt = 1; attempt <= UNINSTALL_HOOK_ATTEMPTS; attempt++) {
    try {
      await runPluginHookInThread(
        { pluginId: row.id, version: row.version, dir, connectionString },
        "onUninstall",
        pluginHookTimeoutMs(),
      );
      return;
    } catch (error) {
      logError(
        row.id,
        `onUninstall failed (attempt ${attempt}/${UNINSTALL_HOOK_ATTEMPTS})`,
        error,
      );
    }
  }
};

let processingJobs: Promise<void> | undefined;
let rerunJobsRequested = false;

export const triggerPluginJobs = (onStateChanged: () => void): Promise<void> => {
  rerunJobsRequested = true;
  if (processingJobs === undefined) {
    processingJobs = (async () => {
      try {
        while (rerunJobsRequested) {
          rerunJobsRequested = false;
          const pending = await db
            .select()
            .from(plugins)
            .where(inArray(plugins.state, JOB_STATES))
            .orderBy(asc(plugins.jobRequestedTimestamp), asc(plugins.id));

          for (const row of pending) {
            const fresh = (
              await db
                .select()
                .from(plugins)
                .where(eq(plugins.id, row.id))
                .limit(1)
            )[0];
            if (fresh === undefined) {
              continue;
            }
            if (fresh.state === "installing") {
              await runInstall(fresh);
              onStateChanged();
            } else if (fresh.state === "upgrading") {
              await runUpgrade(fresh);
              onStateChanged();
            } else if (fresh.state === "uninstalling") {
              await runUninstall(fresh);
              onStateChanged();
            }
          }
        }
      } finally {
        processingJobs = undefined;
      }
    })();
  }
  return processingJobs;
};

/**
 * Rotates per-plugin DB role passwords and registers active specs for already-installed plugins.
 */
export const initializeInstalledPlugins = async (): Promise<void> => {
  const activeRows = await db
    .select()
    .from(plugins)
    .where(inArray(plugins.state, ["installed", "upgrading"]));

  for (const row of activeRows) {
    try {
      await ensurePluginUser(row.id);
      const { connectionString } = await ensurePluginRoleAndSchema(row.id);
      const { pkg, dir } = await openPackageFromDb(row.id, row.version);
      const inspected = await inspectPluginInThread(
        { pluginId: row.id, version: row.version, dir, connectionString },
        LOAD_TIMEOUT_MS,
      );
      await upsertWidgetTypes(row.id, inspected.widgetTypes);
      setActivePluginSpec(row.id, {
        version: row.version,
        dir,
        connectionString,
      });
      if (row.hasUi !== pkg.hasUi) {
        await db
          .update(plugins)
          .set({
            hasUi: pkg.hasUi,
            updatedTimestamp: new Date(),
            updatedByUserId: null,
          })
          .where(eq(plugins.id, row.id));
      }
    } catch (error) {
      logError(row.id, `loading ${row.version} failed`, error);
      await db
        .update(plugins)
        .set({
          state: "failed",
          hasUi: false,
          error: `Loading ${row.version} failed: ${errorMessage(error)}`,
          targetVersion: row.version,
          updatedTimestamp: new Date(),
          updatedByUserId: null,
        })
        .where(eq(plugins.id, row.id));
    }
  }
};

export const bootstrapDefaultPlugins = async (): Promise<void> => {
  const dir = defaultPluginsDir();
  if (!existsSync(dir)) {
    return;
  }
  const bundled = new Map<string, { pkg: PluginPackage; zip: Buffer }>();
  for (const file of await findZipFiles(path.resolve(dir), 3)) {
    try {
      const zip = await readFile(file);
      const pkg = readPluginPackage(new Uint8Array(zip));
      const current = bundled.get(pkg.manifest.id);
      if (
        current === undefined ||
        compareVersions(pkg.manifest.version, current.pkg.manifest.version) > 0
      ) {
        bundled.set(pkg.manifest.id, { pkg, zip });
      }
    } catch (error) {
      console.error(`Skipping default plugin package ${file}:`, error);
    }
  }

  for (const [id, { pkg, zip }] of bundled) {
    const { manifest } = pkg;
    const existing = (
      await db.select().from(plugins).where(eq(plugins.id, id)).limit(1)
    )[0];
    const now = new Date();

    if (existing === undefined) {
      await db.insert(plugins).values({
        id,
        ...manifestColumns(manifest),
        hasUi: false,
        source: "default",
        state: "installing",
        targetVersion: manifest.version,
        installedTimestamp: now,
        createdTimestamp: now,
        updatedTimestamp: now,
        jobRequestedTimestamp: now,
      });
      await saveArchive(id, manifest.version, zip);
      continue;
    }

    if (existing.source === "default" && existing.state === "installed") {
      if (compareVersions(manifest.version, existing.version) > 0) {
        await saveArchive(id, manifest.version, zip);
        await db
          .update(plugins)
          .set({
            state: "upgrading",
            targetVersion: manifest.version,
            error: null,
            jobRequestedTimestamp: now,
            updatedTimestamp: now,
            updatedByUserId: null,
          })
          .where(and(eq(plugins.id, id), eq(plugins.state, "installed")));
      } else {
        // Ensure archive exists for UI file serving and future reinstalls.
        if ((await readArchive(id, existing.version)) === undefined) {
          await saveArchive(id, existing.version, zip);
        }
      }
      continue;
    }

    if (existing.source === "default" && existing.state === "uninstalled") {
      // Keep the latest bundled archive in DB so POST /v1/plugins/:id/install can reinstall without filesystem access.
      await saveArchive(id, manifest.version, zip);
      if (compareVersions(manifest.version, existing.version) > 0) {
        await db
          .update(plugins)
          .set({
            ...manifestColumns(manifest),
            updatedTimestamp: now,
            updatedByUserId: null,
          })
          .where(and(eq(plugins.id, id), eq(plugins.state, "uninstalled")));
        await deleteArchivesExcept(id, manifest.version);
      }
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
