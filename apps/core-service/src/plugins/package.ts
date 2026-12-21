import { createHash } from "node:crypto";
import {
  PLUGIN_API_VERSION,
  PLUGIN_ID_PATTERN,
  PLUGIN_VERSION_PATTERN,
  type PluginManifest,
} from "@total-report/widget-plugin-api";
import { unzipSync } from "fflate";
import { ValidationError } from "../errors/errors.js";

const MIGRATION_FILE = /^migrations\/(\d{4}_[a-z0-9_]+\.sql)$/;
const MAX_UNPACKED_BYTES = 200 * 1024 * 1024;
const MAX_ZIP_ENTRIES = 2_000;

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
  /** sha256 of the zip; identifies the exact build. */
  digest: string;
};

export class InvalidPluginPackageError extends ValidationError {
  constructor(message: string) {
    super(`Invalid plugin package: ${message}`);
  }
}

/**
 * Validates a plugin zip. The package may have its files at the root or
 * inside a single top-level folder.
 */
export const readPluginPackage = (zip: Uint8Array): PluginPackage => {
  let unpackedBytes = 0;
  let entryCount = 0;
  let entries: Record<string, Uint8Array>;
  try {
    entries = unzipSync(zip, {
      filter: (file) => {
        entryCount += 1;
        if (entryCount > MAX_ZIP_ENTRIES) {
          throw new InvalidPluginPackageError(
            `zip exceeds ${MAX_ZIP_ENTRIES} entries.`,
          );
        }
        unpackedBytes += file.originalSize;
        if (unpackedBytes > MAX_UNPACKED_BYTES) {
          throw new InvalidPluginPackageError(
            `unpacked size exceeds ${MAX_UNPACKED_BYTES} bytes.`,
          );
        }
        return !file.name.endsWith("/");
      },
    });
  } catch (error) {
    if (error instanceof InvalidPluginPackageError) {
      throw error;
    }
    throw new InvalidPluginPackageError("not a readable zip file.");
  }

  const files = stripSingleRoot(entries);
  for (const name of Object.keys(files)) {
    if (
      name.startsWith("/") ||
      name.includes("\\") ||
      name.split("/").some((segment) => segment === ".." || segment === "")
    ) {
      throw new InvalidPluginPackageError(`unsafe path "${name}".`);
    }
  }

  const manifest = parseManifest(files["manifest.json"]);
  if (files["server.js"] === undefined) {
    throw new InvalidPluginPackageError("server.js is missing.");
  }

  const hasUi = Object.keys(files).some((name) => name.startsWith("ui/"));
  if (hasUi && files["ui/mf-manifest.json"] === undefined) {
    throw new InvalidPluginPackageError(
      "ui/ must contain the Module Federation manifest ui/mf-manifest.json.",
    );
  }

  const migrations: PluginMigration[] = [];
  for (const [name, content] of Object.entries(files)) {
    if (!name.startsWith("migrations/")) {
      continue;
    }
    const match = MIGRATION_FILE.exec(name);
    if (match === null) {
      throw new InvalidPluginPackageError(
        `"${name}" must be named like migrations/0001_create_items.sql.`,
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
    throw new InvalidPluginPackageError("manifest.json is missing.");
  }
  let raw: Record<string, unknown>;
  try {
    raw = JSON.parse(new TextDecoder().decode(content)) as Record<
      string,
      unknown
    >;
  } catch {
    throw new InvalidPluginPackageError("manifest.json is not valid JSON.");
  }
  const { id, name, version, apiVersion, description } = raw;
  if (typeof id !== "string" || !PLUGIN_ID_PATTERN.test(id)) {
    throw new InvalidPluginPackageError(
      `manifest.json "id" must match ${PLUGIN_ID_PATTERN}.`,
    );
  }
  if (typeof name !== "string" || name.trim().length === 0 || name.length > 256) {
    throw new InvalidPluginPackageError(
      'manifest.json "name" must be 1-256 characters.',
    );
  }
  if (
    typeof version !== "string" ||
    version.length > 64 ||
    !PLUGIN_VERSION_PATTERN.test(version)
  ) {
    throw new InvalidPluginPackageError(
      'manifest.json "version" must be "major.minor.patch".',
    );
  }
  if (apiVersion !== PLUGIN_API_VERSION) {
    throw new InvalidPluginPackageError(
      `manifest.json "apiVersion" ${String(apiVersion)} is not supported; this service implements ${PLUGIN_API_VERSION}.`,
    );
  }
  if (description !== undefined && typeof description !== "string") {
    throw new InvalidPluginPackageError(
      'manifest.json "description" must be a string.',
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
