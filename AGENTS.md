# AI agent guide — Total Report

Proof-of-concept test reporting platform (monorepo). Read this before exploring the tree.

## Stack

| Layer | Location | Tech |
|-------|----------|------|
| API contract | `packages/core-contract` | OpenAPI 3 YAML + Hey API codegen (SDK / Zod / React Query) |
| DB schema | `packages/core-schema` | Drizzle ORM (PostgreSQL) |
| API server | `apps/core-service` | Express + express-openapi-validator |
| Migrations | `apps/core-schema-migrator` | drizzle-kit |
| UI | `apps/core-ui` | Modern.js, React 19, TanStack Query, Tailwind, Radix |
| Integration tests | `test/` | Mocha + earl + generated SDK (`api-client` adapter) |
| Test data | `packages/core-entities-generator` | API-based factories |
| Plugin contract | `packages/plugin-api` | Lifecycle, server and UI context types shared by host and plugins |
| Plugin build | `packages/plugin-build` | `total-report-plugin build`: esbuild (server) + Rsbuild Module Federation (UI) → zip |
| Default plugins | `plugins/*` | `text`, `unique-test-status-counts` widget types |

## Data flow (OpenAPI-first)

```
core-schema (tables) → core-contract/openapi/openapi.yaml → Hey API generate → core-service / core-ui / test
```

Never implement API shapes only in `core-service` or tests — edit the OpenAPI YAML in `core-contract` first, then `pnpm generate`.

## Domain model (short)

- **Launch** — a test run session; contains test entities.
- **Test entity** — `beforeTest` | `test` | `afterTest`; has name, timestamps, status, test case id, and parameter hashes. `behavior` is the behaviors path (product area). `codeRef` is where the test lives in source.
- **Test step** — sub-steps within a test entity.
- **Status / status group** — predefined outcome taxonomy (seeded).
- **User** — email/password auth; must be active **and** email-verified to call protected APIs.

Business context: `docs/motivation.md`. Domain reference: `docs/features/`.

## Commands

```shell
pnpm install          # from repo root
pnpm dev              # DB (Docker) + migrator + services
pnpm build
pnpm test             # Docker test stack + integration tests
```

Per-package: `pnpm --filter @total-report/core-service dev`, etc.
Contract codegen: `pnpm --filter @total-report/core-contract generate`

## Where to change what

| Task | Start here |
|------|------------|
| New API endpoint | `packages/core-contract/openapi/openapi.yaml` → `pnpm generate` → `apps/core-service/src/routes/` + `db/` → wire in `index.ts` |
| DB table/column | `packages/core-schema/src/schema.ts` → `apps/core-schema-migrator` (`pnpm generate` / `migrate`) |
| Auth / access rules | `apps/core-service/src/middleware/auth.ts`, `utils/user-access.ts` |
| UI data fetching | `apps/core-ui/src/hooks/api/` (wraps `src/lib/api-client.ts` + generated React Query options) |
| UI pages | `apps/core-ui/src/routes/` |
| UI components | `apps/core-ui/src/components/ui/` (shadcn-style), `src/containers/` (feature blocks) |
| UI host primitives | `containers/list-filters`, `containers/list`, `containers/detail`; first dashboard slot `launch-overview` (`components/host/dashboard-slot.tsx`). Dashboards and plugins: `docs/motivation.md` |
| Integration test | `test/tests/{domain}/` — use `test/tools/auth.ts` + `core-entities-generator` |
| New test factory | `packages/core-entities-generator/src/` |
| Dashboard widget type | New plugin under `plugins/` (copy `plugins/text`); contract in `packages/plugin-api`. Model: `docs/features/10-dashboards.md#plugins` |
| Plugin host | `apps/core-service/src/plugins/` (jobs, runtime, migrations); `apps/core-ui/src/plugins/` (Module Federation runtime, registries, host components) |

## Cursor rules (auto-loaded by glob)

- `.cursor/rules/architecture.mdc` — always on; monorepo map and workflows
- `.cursor/rules/core-contract.mdc` — OpenAPI / codegen changes
- `.cursor/rules/core-service.mdc` — backend routes and DAOs
- `.cursor/rules/core-ui.mdc` — frontend
- `.cursor/rules/core-schema.mdc` — schema and migrations
- `.cursor/rules/test-conventions.mdc` — `test/**`

## Do not index or edit

- `**/dist/**`, `**/node_modules/**`, `**/.turbo/**`, `coverage/`
- Prefer source over compiled output in `apps/*/dist` and `packages/*/dist`
- Never edit `packages/core-contract/src/generated/**` by hand — regenerate from OpenAPI

## Conventions

- ESM throughout (`"type": "module"`); imports use `.js` extensions in compiled packages.
- Package scope: `@total-report/*`.
- Protected routes require `Authorization: Bearer <accessToken>`; public: `/healthcheck`, `/openapi`, `/v1/auth/*`.
- Tests assert via `@total-report/core-contract` types/clients, not service internals.
- Never commit without explicit user approval.
