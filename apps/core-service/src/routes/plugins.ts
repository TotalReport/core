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
import { PluginsDAO, type PluginEntity } from "../db/plugins.js";
import { ValidationError } from "../errors/errors.js";
import {
  readUninstallImpact,
  requestPluginInstall,
  requestPluginUninstall,
  submitPluginPackage,
} from "../plugins/host.js";
import { getLoadedPlugin } from "../plugins/runtime.js";
import type { RouteHandler } from "../utils/route-handler.js";

export const findPluginsRoute: RouteHandler<FindPluginsData> = async () => {
  const items = await new PluginsDAO().findAll();
  return { status: 200, body: { items: items.map(toPluginResponse) } };
};

export const readPluginRoute: RouteHandler<ReadPluginData> = async ({
  params,
}) => {
  const item = await new PluginsDAO().findById(params.id);
  if (item === undefined) {
    return { status: 404, body: { message: "Plugin is not found." } };
  }
  return { status: 200, body: toPluginResponse(item) };
};

export const createPluginRoute: RouteHandler<CreatePluginData> = async ({
  file,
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
  const row = await submitPluginPackage(zip);
  return { status: 202, body: toPluginResponse(row) };
};

export const installPluginRoute: RouteHandler<InstallPluginData> = async ({
  params,
}) => {
  const row = await requestPluginInstall(params.id);
  return { status: 202, body: toPluginResponse(row) };
};

export const uninstallPluginRoute: RouteHandler<UninstallPluginData> = async ({
  params,
}) => {
  const row = await requestPluginUninstall(params.id);
  return { status: 202, body: toPluginResponse(row) };
};

export const readPluginUninstallImpactRoute: RouteHandler<
  ReadPluginUninstallImpactData
> = async ({ params }) => {
  return { status: 200, body: await readUninstallImpact(params.id) };
};

/**
 * Static files of the loaded plugin UI (Module Federation remote). Public,
 * because browsers load remote scripts without an Authorization header.
 */
export const pluginUiFilesHandler: RequestHandler = (req, res) => {
  const { id, version } = req.params as { id: string; version: string };
  const file = (req.params as Record<string, string>)[0] ?? "";
  const entry = getLoadedPlugin(id);
  if (
    entry === undefined ||
    !entry.hasUi ||
    entry.manifest.version !== version
  ) {
    res.status(404).send({ message: "Plugin UI is not found." });
    return;
  }
  const root = path.join(entry.dir, "ui");
  const target = path.resolve(root, file);
  if (!target.startsWith(root + path.sep)) {
    res.status(404).send({ message: "Plugin UI file is not found." });
    return;
  }
  const entryFile = file === "mf-manifest.json" || file === "remoteEntry.js";
  res.setHeader(
    "Cache-Control",
    entryFile ? "no-cache" : "public, max-age=31536000, immutable",
  );
  res.sendFile(target, (error) => {
    if (error !== undefined && !res.headersSent) {
      res.status(404).send({ message: "Plugin UI file is not found." });
    }
  });
};

export const toPluginResponse = (row: PluginEntity) => {
  const loaded = getLoadedPlugin(row.id);
  const active = loaded !== undefined && loaded.manifest.version === row.version;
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
    widgetTypeIds: active ? [...loaded.widgetTypes.keys()].sort() : [],
    uiManifestUrl:
      active && loaded.hasUi
        ? `/v1/plugins/${row.id}/${row.version}/ui/mf-manifest.json`
        : undefined,
    installedTimestamp: row.installedTimestamp.toISOString(),
    updatedTimestamp: row.updatedTimestamp.toISOString(),
  };
};
