import { existsSync } from "node:fs";
import { mkdir, rename, rm, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import type { PluginPackage } from "./package.js";

const COMPLETE_MARKER = ".complete";

export const pluginsUiCacheDir = (): string =>
  path.resolve(
    process.env["PLUGINS_CACHE_DIR"] ??
      path.join(os.tmpdir(), "total-report-plugins-ui"),
  );

export const cachedUiDirPath = (pluginId: string, version: string): string =>
  path.join(pluginsUiCacheDir(), pluginId, version, "ui");

export const isUiCached = (pluginId: string, version: string): boolean =>
  existsSync(path.join(pluginsUiCacheDir(), pluginId, version, COMPLETE_MARKER));

/**
 * Extracts only the `ui/` static assets of a plugin package into
 * `<cache>/<id>/<version>/ui`. Server code is never extracted by `core-service`.
 */
export const extractPluginUi = async (pkg: PluginPackage): Promise<string> => {
  const { id, version } = pkg.manifest;
  const baseDir = path.join(pluginsUiCacheDir(), id, version);
  if (existsSync(path.join(baseDir, COMPLETE_MARKER))) {
    return path.join(baseDir, "ui");
  }

  const staging = `${baseDir}.staging-${process.pid}-${Date.now()}`;
  await rm(staging, { recursive: true, force: true });
  for (const [name, content] of Object.entries(pkg.files)) {
    if (!name.startsWith("ui/")) {
      continue;
    }
    const target = path.join(staging, ...name.split("/"));
    await mkdir(path.dirname(target), { recursive: true });
    await writeFile(target, content);
  }
  await mkdir(staging, { recursive: true });
  await writeFile(path.join(staging, COMPLETE_MARKER), pkg.digest);
  await rm(baseDir, { recursive: true, force: true });
  await mkdir(path.dirname(baseDir), { recursive: true });
  await rename(staging, baseDir);
  return path.join(baseDir, "ui");
};

export const removePluginCache = async (pluginId: string): Promise<void> => {
  await rm(path.join(pluginsUiCacheDir(), pluginId), {
    recursive: true,
    force: true,
  });
};
