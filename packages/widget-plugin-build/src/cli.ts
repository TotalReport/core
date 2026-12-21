#!/usr/bin/env node
import path from "node:path";
import { buildPlugin } from "./index.js";

const [command = "build", target = "."] = process.argv.slice(2);

if (command !== "build") {
  console.error(
    `Unknown command "${command}". Usage: total-report-widget-plugin build [dir]`,
  );
  process.exit(1);
}

try {
  const { manifest, zipPath } = await buildPlugin(path.resolve(target));
  console.log(`Built ${manifest.id}@${manifest.version} -> ${zipPath}`);
} catch (error) {
  console.error(error instanceof Error ? error.message : error);
  process.exit(1);
}
