import { createHash } from "node:crypto";
import { existsSync } from "node:fs";
import { mkdir, rename, rm, writeFile } from "node:fs/promises";
import path from "node:path";
import {
  PLUGIN_API_VERSION,
  PLUGIN_ID_PATTERN,
  PLUGIN_VERSION_PATTERN,
  type PluginManifest,
} from "@total-report/widget-plugin-api";
import { unzipSync } from "fflate";
import { pluginsCacheDir } from "./config.js";

const MIGRATION_FILE = /^migrations\/(\d{4}_[a-z0-9_]+\.sql)$/;
const MAX_UNPACKED_BYTES = 200 * 1024 * 1024;
const MAX_ZIP_ENTRIES = 2_000;
const COMPLETE_MARKER = ".complete";

export type PluginMigration = {
  name: string;
  sql: string;
  checksum: string;
};

export type PluginPackage = {
  manifest: PluginManifest;
  files: Record<string, Uint8Array>;
  migrations: PluginMigration[];
  hasUi: boolean;
  digest: string;
};

export const readPluginPackage = (zip: Uint8Array): PluginPackage => {
  let unpackedBytes = 0;
  let entryCount = 0;
  let entries: Record<string, Uint8Array>;
  try {
    entries = unzipSync(zip, {
      filter: (file) => {
        entryCount += 1;
        if (entryCount > MAX_ZIP_ENTRIES) {
          throw new Error(
            `Invalid plugin package: zip exceeds ${MAX_ZIP_ENTRIES} entries.`,
          );
        }
        unpackedBytes += file.originalSize;
        if (unpackedBytes > MAX_UNPACKED_BYTES) {
          throw new Error(
            `Invalid plugin package: unpacked size exceeds ${MAX_UNPACKED_BYTES} bytes.`,
          );
        }
        return !file.name.endsWith("/");
      },
    });
  } catch (error) {
    if (
      error instanceof Error &&
      error.message.startsWith("Invalid plugin package:")
    ) {
      throw error;
    }
    throw new Error("Invalid plugin package: not a readable zip file.");
  }

  const files = stripSingleRoot(entries);
  for (const name of Object.keys(files)) {
    if (
      name.startsWith("/") ||
      name.includes("\\") ||
      name.split("/").some((segment) => segment === ".." || segment === "")
    ) {
      throw new Error(`Invalid plugin package: unsafe path "${name}".`);
    }
  }

  const manifest = parseManifest(files["manifest.json"]);
  if (files["server.js"] === undefined) {
    throw new Error("Invalid plugin package: server.js is missing.");
  }

  const hasUi = Object.keys(files).some((name) => name.startsWith("ui/"));
  if (hasUi && files["ui/mf-manifest.json"] === undefined) {
    throw new Error(
      "Invalid plugin package: ui/ must contain ui/mf-manifest.json.",
    );
  }

  const migrations: PluginMigration[] = [];
  for (const [name, content] of Object.entries(files)) {
    if (!name.startsWith("migrations/")) {
      continue;
    }
    const match = MIGRATION_FILE.exec(name);
    if (match === null) {
      throw new Error(
        `Invalid plugin package: "${name}" must be named like migrations/0001_create_items.sql.`,
      );
    }
    const sql = new TextDecoder().decode(content);
    migrations.push({
      name: match[1]!,
      sql,
      checksum: createHash("sha256").update(sql).digest("hex"),
    });
  }
  migrations.sort((a, b) => a.name.localeCompare(b.name));

  return {
    manifest,
    files,
    migrations,
    hasUi,
    digest: createHash("sha256").update(zip).digest("hex"),
  };
};

const stripSingleRoot = (
  entries: Record<string, Uint8Array>,
): Record<string, Uint8Array> => {
  if (entries["manifest.json"] !== undefined) {
    return entries;
  }
  const roots = new Set(Object.keys(entries).map((name) => name.split("/")[0]));
  const [root] = [...roots];
  if (roots.size !== 1 || entries[`${root}/manifest.json`] === undefined) {
    return entries;
  }
  return Object.fromEntries(
    Object.entries(entries).map(([name, content]) => [
      name.slice(root!.length + 1),
      content,
    ]),
  );
};

const parseManifest = (content: Uint8Array | undefined): PluginManifest => {
  if (content === undefined) {
    throw new Error("Invalid plugin package: manifest.json is missing.");
  }
  let raw: Record<string, unknown>;
  try {
    raw = JSON.parse(new TextDecoder().decode(content)) as Record<
      string,
      unknown
    >;
  } catch {
    throw new Error("Invalid plugin package: manifest.json is not valid JSON.");
  }
  const { id, name, version, apiVersion, description } = raw;
  if (typeof id !== "string" || !PLUGIN_ID_PATTERN.test(id)) {
    throw new Error(
      `Invalid plugin package: manifest.json "id" must match ${PLUGIN_ID_PATTERN}.`,
    );
  }
  if (typeof name !== "string" || name.trim().length === 0 || name.length > 256) {
    throw new Error(
      'Invalid plugin package: manifest.json "name" must be 1-256 characters.',
    );
  }
  if (
    typeof version !== "string" ||
    version.length > 64 ||
    !PLUGIN_VERSION_PATTERN.test(version)
  ) {
    throw new Error(
      'Invalid plugin package: manifest.json "version" must be "major.minor.patch".',
    );
  }
  if (apiVersion !== PLUGIN_API_VERSION) {
    throw new Error(
      `Invalid plugin package: manifest.json "apiVersion" ${String(apiVersion)} is not supported; this worker implements ${PLUGIN_API_VERSION}.`,
    );
  }
  if (description !== undefined && typeof description !== "string") {
    throw new Error(
      'Invalid plugin package: manifest.json "description" must be a string.',
    );
  }
  return {
    id,
    name: name.trim(),
    version,
    apiVersion,
    ...(description !== undefined ? { description } : {}),
  };
};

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

export const compareVersions = (left: string, right: string): number => {
  const a = left.split(".").map(Number);
  const b = right.split(".").map(Number);
  for (let index = 0; index < 3; index++) {
    const diff = (a[index] ?? 0) - (b[index] ?? 0);
    if (diff !== 0) {
      return Math.sign(diff);
    }
  }
  return 0;
};

export const errorMessage = (error: unknown): string =>
  error instanceof Error ? error.message : String(error);
