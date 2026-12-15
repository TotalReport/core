#!/usr/bin/env node
/**
 * Pick the newest stable npm version on a major line that is at least
 * `minAgeDays` old (default 14).
 *
 * Usage:
 *   node pick-aged-versions.mjs express@4 @tanstack/react-query@5 zod
 *   node pick-aged-versions.mjs --min-age=14 package[@major] ...
 *
 * Prints one line per package: name major latest safe published
 */
import https from "node:https";

const args = process.argv.slice(2);
let minAgeDays = 14;
const targets = [];

for (const arg of args) {
  if (arg.startsWith("--min-age=")) {
    minAgeDays = Number(arg.slice("--min-age=".length));
    continue;
  }
  targets.push(arg);
}

if (targets.length === 0) {
  console.error(
    "Usage: node pick-aged-versions.mjs [--min-age=14] name[@major] ...",
  );
  process.exit(1);
}

const cutoff = Date.now() - minAgeDays * 24 * 60 * 60 * 1000;

function get(name) {
  return new Promise((resolve, reject) => {
    https
      .get(
        `https://registry.npmjs.org/${encodeURIComponent(name)}`,
        (res) => {
          let data = "";
          res.on("data", (c) => (data += c));
          res.on("end", () => {
            if (res.statusCode && res.statusCode >= 400) {
              reject(new Error(`${name}: HTTP ${res.statusCode}`));
              return;
            }
            resolve(JSON.parse(data));
          });
        },
      )
      .on("error", reject);
  });
}

function sortSemver(a, b) {
  const pa = a.split(".").map(Number);
  const pb = b.split(".").map(Number);
  for (let i = 0; i < Math.max(pa.length, pb.length); i++) {
    if ((pa[i] || 0) !== (pb[i] || 0)) return (pa[i] || 0) - (pb[i] || 0);
  }
  return 0;
}

function isStable(version) {
  return /^\d+\.\d+\.\d+$/.test(version);
}

for (const raw of targets) {
  const at = raw.lastIndexOf("@");
  // scoped: @scope/name or @scope/name@major
  let name;
  let major;
  if (raw.startsWith("@")) {
    if (at > 0) {
      name = raw.slice(0, at);
      major = raw.slice(at + 1);
    } else {
      name = raw;
    }
  } else if (at > 0) {
    name = raw.slice(0, at);
    major = raw.slice(at + 1);
  } else {
    name = raw;
  }

  const meta = await get(name);
  const latestTag = meta["dist-tags"]?.latest;
  const resolvedMajor =
    major !== undefined
      ? Number(major)
      : Number(String(latestTag).split(".")[0]);

  const re = new RegExp(`^${resolvedMajor}\\.\\d+\\.\\d+$`);
  const versions = Object.keys(meta.versions || {})
    .filter((v) => isStable(v) && re.test(v))
    .sort(sortSemver);

  let safe = null;
  for (let i = versions.length - 1; i >= 0; i--) {
    const v = versions[i];
    const t = Date.parse(meta.time[v]);
    if (!Number.isNaN(t) && t <= cutoff) {
      safe = v;
      break;
    }
  }

  const latestOnMajor = versions.at(-1) ?? null;
  console.log(
    JSON.stringify({
      name,
      major: resolvedMajor,
      latestOnMajor,
      latestOnMajorPublished: latestOnMajor ? meta.time[latestOnMajor] : null,
      safe,
      safePublished: safe ? meta.time[safe] : null,
      npmLatest: latestTag,
      npmLatestPublished: latestTag ? meta.time[latestTag] : null,
      minAgeDays,
    }),
  );
}
