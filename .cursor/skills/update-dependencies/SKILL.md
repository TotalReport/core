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
| `@ts-rest/*` unmaintained; last stable `3.52.1` | Stay; do not take `3.53` RCs. Plan future oRPC/OpenAPI migration separately. |
| ts-rest peers Zod 3 + Express 4 | Keep **Zod 3** and **Express 4** (not Zod 4 / Express 5). |
| React | On **19.3.1** (aged). `@ts-rest/react-query` + `react-side-effect` still peer-declare ≤18 — allowed via `peerDependencyRules`. |
| Biome | On **2.6.9** in `core-ui` (`css.parser.tailwindDirectives`, Storybook overrides for `any` / story names). Prefer aged patch on 2.x; expect mass format on major bumps. |
| msw-storybook-addon | On **3.0.3** (CSF3 `mswLoader()`). Optional for the app; only Storybook MSW. |
| Modern.js / Storybook | Already on recent lines; do not downgrade to satisfy age; do not pull builds &lt; 14 days old. |

Contract-first stack: bump `@total-report/core-contract` peers carefully; UI/tests talk via contract only.

## Commit style (when asked)

Follow repo git rules. Message focuses on why, e.g.:

```text
Bump data-stack deps and add Drizzle SQL order/column helpers.
```

Never commit without explicit user approval; never force-push.

## Helper script

`scripts/pick-aged-versions.mjs` prints one JSON object per package with `safe` (aged pick) and `latestOnMajor`. Prefer `safe` for the install target.
