import { existsSync } from "node:fs";
import { mkdir, rename, rm, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import type { PluginPackage } from "./package.js";

const COMPLETE_MARKER = ".complete";

export const pluginsCacheDir = (): string =>
  path.resolve(
    process.env["PLUGINS_CACHE_DIR"] ??
      path.join(os.tmpdir(), "total-report-plugins"),
  );

/**
 * Extracts the package into `<cache>/<id>/<version>-<digest>` once and
 * returns that directory. The digest keeps re-uploads of a version apart.
 */
export const extractPluginPackage = async (
  pkg: PluginPackage,
): Promise<string> => {
  const { id, version } = pkg.manifest;
  const dir = path.join(
    pluginsCacheDir(),
    id,
    `${version}-${pkg.digest.slice(0, 16)}`,
  );
  if (existsSync(path.join(dir, COMPLETE_MARKER))) {
    return dir;
  }

  const staging = `${dir}.staging-${process.pid}-${Date.now()}`;
  await rm(staging, { recursive: true, force: true });
  for (const [name, content] of Object.entries(pkg.files)) {
    const target = path.join(staging, ...name.split("/"));
    await mkdir(path.dirname(target), { recursive: true });
    await writeFile(target, content);
  }
  await writeFile(path.join(staging, COMPLETE_MARKER), "");
  await rm(dir, { recursive: true, force: true });
  await rename(staging, dir);
  return dir;
};

export const removePluginCache = async (pluginId: string): Promise<void> => {
  await rm(path.join(pluginsCacheDir(), pluginId), {
    recursive: true,
    force: true,
  });
};
