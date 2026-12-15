---
name: update-dependencies
description: >-
  Update Total Report monorepo npm dependencies using an aged-stable policy
  (publish date at least 14 days old) to reduce supply-chain malware risk.
  Use when the user asks to bump, upgrade, or update dependencies, package.json
  versions, pnpm lockfile, or "update deps".
---

# Update dependencies (aged stables)

## Policy (non-negotiable)

- Only install **stable** versions (`x.y.z`, no `-alpha` / `-beta` / `-rc`).
- Version must be published on npm **at least 14 days ago** (malware cooling period).
- Prefer the **newest version on the current major** that satisfies the age floor.
- Take a **new major** only when peers/compat allow it and the user did not forbid majors; still apply the 14-day floor.
- If `^` / `~` would resolve a version newer than the age floor, **pin an exact version** (no range) for that package.
- Do **not** edit the plan file or invent unrelated refactors while bumping.

## Workflow

Work in **batches by family** (e.g. ts-rest → Zod/Express → data stack → UI → tooling). After each batch the user may say commit/push; otherwise leave uncommitted until asked.

1. **Inventory** — read relevant `package.json` files; note current versions and peer constraints.
2. **Pick aged versions** — run the helper (from repo root):

```bash
node .cursor/skills/update-dependencies/scripts/pick-aged-versions.mjs express@4 zod@3 @tanstack/react-query@5
```

Use `@major` when staying on a line (required when `latest` is a newer major you must not take).

3. **Apply** — update `package.json` specs; run `pnpm install`.
4. **Verify** — typecheck touched packages (`pnpm --filter … exec tsc --noEmit -p tsconfig.json`). Fix compile breaks caused by the bump; do not expand scope.
5. **Report** — short table of bumps; list anything skipped and why (peers, major risk, age).

## Total Report constraints (as of last pass)

| Constraint | Action |
|------------|--------|
| OpenAPI stack | Pin aged `@hey-api/openapi-ts` (+ plugins) and `express-openapi-validator`. Keep **Zod 3** and **Express 4** (not Zod 4 / Express 5). |
| React | On **19.3.1** (aged). Keep TanStack Query 5 aligned with Hey API React Query plugin. |
| Biome | On **2.6.9** in `core-ui` (`css.parser.tailwindDirectives`, Storybook overrides for `any` / story names). Prefer aged patch on 2.x; expect mass format on major bumps. |
| lucide-react | On **1.85.0** (aged). Pin exact while newer 1.x is &lt; 14 days. |
| Node | Repo floor **≥26** (LTS Lithium). Docker `node:26-slim`; `.nvmrc` `lts/lithium`. `@types/node` **26.6.11** (aged). |
| msw | On **3.0.8** (aged). Addon stays 3.0.3; peers `msw >= 2`. |
| packageManager | **pnpm@12.25.1** (aged on 12.x; newer 12.29 still &lt; 14 days). Keep Dockerfile `corepack prepare` in sync. Node 26+ images omit Corepack — install via `npm i -g corepack@…` before `corepack enable`. Lifecycle scripts: `allowBuilds` in `pnpm-workspace.yaml` (replaces removed `onlyBuiltDependencies`). |
| msw-storybook-addon | On **3.0.3** (CSF3 `mswLoader()`). Optional for the app; only Storybook MSW. |
| Modern.js / Storybook | Already on recent lines; do not downgrade to satisfy age; do not pull builds &lt; 14 days old. |
| lint-staged / mocha | **lint-staged 17.6.3**, **mocha 12.0.3** (aged; skip lint-staged 17.7 until ≥14 days). `@types/mocha` stays **10.0.10**. |

Contract-first stack: bump `@total-report/core-contract` peers carefully; UI/tests talk via contract only.

## Commit style (when asked)

Follow repo git rules. Message focuses on why, e.g.:

```text
Bump data-stack deps and add Drizzle SQL order/column helpers.
```

Never commit without explicit user approval; never force-push.

## Helper script

`scripts/pick-aged-versions.mjs` prints one JSON object per package with `safe` (aged pick) and `latestOnMajor`. Prefer `safe` for the install target.
