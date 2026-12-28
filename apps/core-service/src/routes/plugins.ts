import { readFile, rm } from "node:fs/promises";
import path from "node:path";
import type {
  CreatePluginData,
  FindPluginsData,
  InstallPluginData,
  ReadPluginData,
  ReadPluginUninstallImpactData,
  UninstallPluginData,
} from "@total-report/core-contract/client/types";
import type { RequestHandler } from "express";
import { DashboardWidgetTypesDAO } from "../db/dashboard-widget-types.js";
import { PluginsDAO, type PluginEntity } from "../db/plugins.js";
import { ValidationError } from "../errors/errors.js";
import {
  readUninstallImpact,
  requestPluginInstall,
  requestPluginUninstall,
  resolvePluginUiDir,
  submitPluginPackage,
} from "../plugins/service.js";
import { requireUserId, type RouteHandler } from "../utils/route-handler.js";

const ALLOWED_UI_EXTENSIONS = new Set([
  ".js",
  ".mjs",
  ".cjs",
  ".css",
  ".json",
  ".map",
  ".woff",
  ".woff2",
  ".ttf",
  ".png",
  ".jpg",
  ".jpeg",
  ".webp",
  ".gif",
  ".ico",
]);

export const findPluginsRoute: RouteHandler<FindPluginsData> = async () => {
  const items = await new PluginsDAO().findAll();
  const typesByPlugin = await new DashboardWidgetTypesDAO().findIdsByPluginIds(
    items.map((item) => item.id),
  );
  return {
    status: 200,
    body: {
      items: items.map((row) =>
        toPluginResponse(row, typesByPlugin.get(row.id) ?? []),
      ),
    },
  };
};

export const readPluginRoute: RouteHandler<ReadPluginData> = async ({
  params,
}) => {
  const item = await new PluginsDAO().findById(params.id);
  if (item === undefined) {
    return { status: 404, body: { message: "Plugin is not found." } };
  }
  const typesByPlugin = await new DashboardWidgetTypesDAO().findIdsByPluginIds([
    item.id,
  ]);
  return {
    status: 200,
    body: toPluginResponse(item, typesByPlugin.get(item.id) ?? []),
  };
};

export const createPluginRoute: RouteHandler<CreatePluginData> = async ({
  file,
  userId,
}) => {
  if (file === undefined) {
    throw new ValidationError('Attach the plugin zip as the "file" part.');
  }
  let zip: Buffer;
  try {
    zip = await readFile(file.path);
  } finally {
    if (file.ephemeral) {
      await rm(file.path, { force: true });
    }
  }
  const row = await submitPluginPackage(zip, requireUserId(userId));
  const typesByPlugin = await new DashboardWidgetTypesDAO().findIdsByPluginIds([
    row.id,
  ]);
  return {
    status: 202,
    body: toPluginResponse(row, typesByPlugin.get(row.id) ?? []),
  };
};

export const installPluginRoute: RouteHandler<InstallPluginData> = async ({
  params,
  userId,
}) => {
  const row = await requestPluginInstall(params.id, requireUserId(userId));
  return { status: 202, body: toPluginResponse(row, []) };
};

export const uninstallPluginRoute: RouteHandler<UninstallPluginData> = async ({
  params,
  userId,
}) => {
  const row = await requestPluginUninstall(params.id, requireUserId(userId));
  return { status: 202, body: toPluginResponse(row, []) };
};

export const readPluginUninstallImpactRoute: RouteHandler<
  ReadPluginUninstallImpactData
> = async ({ params }) => {
  return { status: 200, body: await readUninstallImpact(params.id) };
};

/**
 * Static files of the installed plugin UI (Module Federation remote). Public,
 * because browsers load remote scripts without an Authorization header.
 */
export const pluginUiFilesHandler: RequestHandler = (req, res, next) => {
  void (async () => {
    try {
      const { id, version } = req.params as { id: string; version: string };
      const file = (req.params as Record<string, string>)[0] ?? "";
      const ext = path.extname(file).toLowerCase();
      if (!ALLOWED_UI_EXTENSIONS.has(ext)) {
        res.status(404).send({ message: "Plugin UI file is not found." });
        return;
      }
      const root = await resolvePluginUiDir(id, version);
      if (root === undefined) {
        res.status(404).send({ message: "Plugin UI is not found." });
        return;
      }
      const resolvedRoot = path.resolve(root);
      const target = path.resolve(resolvedRoot, file);
      if (!target.startsWith(resolvedRoot + path.sep)) {
        res.status(404).send({ message: "Plugin UI file is not found." });
        return;
      }
      const entryFile = file === "mf-manifest.json" || file === "remoteEntry.js";
      res.setHeader("X-Content-Type-Options", "nosniff");
      res.setHeader(
        "Cache-Control",
        entryFile ? "no-cache" : "public, max-age=31536000, immutable",
      );
      res.sendFile(target, (error) => {
        if (error !== undefined && !res.headersSent) {
          res.status(404).send({ message: "Plugin UI file is not found." });
        }
      });
    } catch (error) {
      next(error);
    }
  })();
};

export const toPluginResponse = (
  row: PluginEntity,
  widgetTypeIds: string[],
) => {
  const active = row.state === "installed" || row.state === "upgrading";
  return {
    id: row.id,
    name: row.name,
    version: row.version,
    apiVersion: row.apiVersion,
    description: row.description ?? undefined,
    source: row.source,
    state: row.state,
    error: row.error ?? undefined,
    targetVersion: row.targetVersion ?? undefined,
    widgetTypeIds: active ? widgetTypeIds : [],
    uiManifestUrl:
      active && row.hasUi
        ? `/v1/plugins/${row.id}/${row.version}/ui/mf-manifest.json`
        : undefined,
    installedTimestamp: row.installedTimestamp.toISOString(),
    createdTimestamp: row.createdTimestamp.toISOString(),
    updatedTimestamp: row.updatedTimestamp.toISOString(),
    createdByUserId: row.createdByUserId,
    updatedByUserId: row.updatedByUserId,
  };
};
