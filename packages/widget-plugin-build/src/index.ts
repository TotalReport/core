import { existsSync } from "node:fs";
import {
  cp,
  mkdir,
  readFile,
  readdir,
  rm,
  writeFile,
} from "node:fs/promises";
import path from "node:path";
import { pluginModuleFederation } from "@module-federation/rsbuild-plugin";
import { createRsbuild } from "@rsbuild/core";
import { pluginReact } from "@rsbuild/plugin-react";
import {
  PLUGIN_API_VERSION,
  PLUGIN_ID_PATTERN,
  PLUGIN_VERSION_PATTERN,
  type PluginManifest,
} from "@total-report/widget-plugin-api";
import { build as esbuild } from "esbuild";
import { zipSync } from "fflate";

/** Packages the host provides as Module Federation singletons. */
const HOST_SHARED = [
  "react",
  "react-dom",
  "@tanstack/react-query",
  "@total-report/widget-plugin-api",
];

const MIGRATION_FILE = /^\d{4}_[a-z0-9_]+\.sql$/;

export type BuildResult = {
  manifest: PluginManifest;
  zipPath: string;
};

/**
 * Builds `<root>` into `dist/` (the unpacked package) and
 * `release/<id>-<version>.zip` (what the host installs).
 *
 * Layout read from `<root>`: `manifest.json`, `src/server.ts`,
 * optional `src/ui.tsx`, optional `migrations/NNNN_name.sql`.
 */
export const buildPlugin = async (root: string): Promise<BuildResult> => {
  const manifest = await readManifest(root);
  const distDir = path.join(root, "dist");
  await rm(distDir, { recursive: true, force: true });
  await mkdir(distDir, { recursive: true });

  await buildServer(root, distDir);
  await buildUi(root, distDir, manifest);
  await copyMigrations(root, distDir);
  await writeFile(
    path.join(distDir, "manifest.json"),
    `${JSON.stringify(manifest, null, 2)}\n`,
  );

  const releaseDir = path.join(root, "release");
  await rm(releaseDir, { recursive: true, force: true });
  await mkdir(releaseDir, { recursive: true });
  const zipPath = path.join(
    releaseDir,
    `${manifest.id}-${manifest.version}.zip`,
  );
  await writeFile(zipPath, zipSync(await collectFiles(distDir), { level: 9 }));

  return { manifest, zipPath };
};

const readManifest = async (root: string): Promise<PluginManifest> => {
  const raw = JSON.parse(
    await readFile(path.join(root, "manifest.json"), "utf8"),
  ) as Partial<PluginManifest>;
  if (typeof raw.id !== "string" || !PLUGIN_ID_PATTERN.test(raw.id)) {
    throw new Error(`manifest.json: "id" must match ${PLUGIN_ID_PATTERN}.`);
  }
  if (typeof raw.name !== "string" || raw.name.trim().length === 0) {
    throw new Error('manifest.json: "name" is required.');
  }
  if (
    typeof raw.version !== "string" ||
    !PLUGIN_VERSION_PATTERN.test(raw.version)
  ) {
    throw new Error('manifest.json: "version" must be "major.minor.patch".');
  }
  if (raw.apiVersion !== PLUGIN_API_VERSION) {
    throw new Error(
      `manifest.json: "apiVersion" must be ${PLUGIN_API_VERSION}.`,
    );
  }
  return {
    id: raw.id,
    name: raw.name,
    version: raw.version,
    apiVersion: raw.apiVersion,
    ...(raw.description !== undefined ? { description: raw.description } : {}),
  };
};

const findEntry = (root: string, names: string[]): string | undefined =>
  names
    .map((name) => path.join(root, "src", name))
    .find((candidate) => existsSync(candidate));

const buildServer = async (root: string, distDir: string) => {
  const entry = findEntry(root, ["server.ts", "server.js"]);
  if (entry === undefined) {
    throw new Error("src/server.ts is required.");
  }
  await esbuild({
    entryPoints: [entry],
    outfile: path.join(distDir, "server.js"),
    bundle: true,
    platform: "node",
    format: "esm",
    target: "node22",
    legalComments: "none",
    logLevel: "warning",
    // Bundled CommonJS dependencies may call require().
    banner: {
      js: "import { createRequire as __createRequire } from 'node:module'; const require = __createRequire(import.meta.url);",
    },
  });
};

const buildUi = async (
  root: string,
  distDir: string,
  manifest: PluginManifest,
) => {
  const entry = findEntry(root, ["ui.tsx", "ui.ts", "ui.jsx", "ui.js"]);
  if (entry === undefined) {
    return;
  }

  const packageJson = JSON.parse(
    await readFile(path.join(root, "package.json"), "utf8"),
  ) as {
    dependencies?: Record<string, string>;
    peerDependencies?: Record<string, string>;
  };
  const declared = {
    ...packageJson.peerDependencies,
    ...packageJson.dependencies,
  };
  const shared: Record<string, { singleton: true; requiredVersion: string }> =
    {};
  for (const name of HOST_SHARED.filter(
    (item) => declared[item] !== undefined,
  )) {
    shared[name] = {
      singleton: true,
      requiredVersion: `^${await installedVersion(root, name)}`,
    };
  }

  // Remotes need an entry; the host only loads the exposed module.
  const stubEntry = path.join(
    root,
    "node_modules",
    ".cache",
    "total-report-widget-plugin",
    "entry.js",
  );
  await mkdir(path.dirname(stubEntry), { recursive: true });
  await writeFile(stubEntry, "export {};\n");

  const rsbuild = await createRsbuild({
    cwd: root,
    rsbuildConfig: {
      mode: "production",
      source: { entry: { index: stubEntry } },
      output: {
        target: "web",
        distPath: { root: path.join(distDir, "ui") },
        assetPrefix: "auto",
        injectStyles: true,
        cleanDistPath: true,
      },
      tools: {
        rspack: (config) => {
          // Per version, so an upgrade loaded in the same page does not pick
          // up the previous version's chunks. Set after the federation plugin,
          // which names it after the remote only.
          config.output = {
            ...config.output,
            chunkLoadingGlobal:
              `chunk_total_report_plugin_${manifest.id}_${manifest.version}`.replace(
                /\W/g,
                "_",
              ),
          };
        },
      },
      plugins: [
        pluginReact(),
        pluginModuleFederation({
          name: `total_report_plugin_${manifest.id.replaceAll("-", "_")}`,
          filename: "remoteEntry.js",
          exposes: { "./plugin": entry },
          shared,
          manifest: true,
          dts: false,
        }),
      ],
    },
  });
  await rsbuild.build();
};

/** Version actually installed, so `workspace:*` and ranges become semver. */
const installedVersion = async (root: string, name: string) => {
  const packageJson = JSON.parse(
    await readFile(
      path.join(root, "node_modules", ...name.split("/"), "package.json"),
      "utf8",
    ),
  ) as { version: string };
  return packageJson.version;
};

const copyMigrations = async (root: string, distDir: string) => {
  const source = path.join(root, "migrations");
  if (!existsSync(source)) {
    return;
  }
  const files = (await readdir(source)).filter((name) => name.endsWith(".sql"));
  for (const name of files) {
    if (!MIGRATION_FILE.test(name)) {
      throw new Error(
        `migrations/${name}: file names must look like 0001_create_items.sql.`,
      );
    }
  }
  await mkdir(path.join(distDir, "migrations"), { recursive: true });
  for (const name of files) {
    await cp(path.join(source, name), path.join(distDir, "migrations", name));
  }
};

const collectFiles = async (
  dir: string,
  prefix = "",
): Promise<Record<string, Uint8Array>> => {
  const files: Record<string, Uint8Array> = {};
  for (const entry of await readdir(dir, { withFileTypes: true })) {
    const relative = prefix === "" ? entry.name : `${prefix}/${entry.name}`;
    const absolute = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      Object.assign(files, await collectFiles(absolute, relative));
    } else if (entry.isFile()) {
      files[relative] = new Uint8Array(await readFile(absolute));
    }
  }
  return files;
};
