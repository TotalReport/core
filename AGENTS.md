# AI agent guide — Total Report

Proof-of-concept test reporting platform (monorepo). Read this before exploring the tree.

## Stack

| Layer               | Location                           | Tech                                                                                        |
| ------------------- | ---------------------------------- | ------------------------------------------------------------------------------------------- |
| API contract        | `packages/core-contract`           | OpenAPI 3 YAML + Hey API codegen (SDK / Zod / React Query)                                  |
| DB schema           | `packages/core-schema`             | Drizzle ORM (PostgreSQL `core` schema)                                                      |
| API server          | `apps/core-service`                | Express + express-openapi-validator                                                         |
| Widget worker       | `apps/widget-worker`               | Separate worker service: plugin lifecycle + widget calculations in `worker_threads`         |
| Migrations          | `apps/core-schema-migrator`        | drizzle-kit (`core` tables + `report` read-only views + DB roles)                           |
| UI                  | `apps/core-ui`                     | Modern.js, React 19, TanStack Query, Tailwind, Radix, Module Federation runtime             |
| Integration tests   | `test/`                            | Mocha + earl + generated SDK (`api-client` adapter)                                         |
| Test data           | `packages/core-entities-generator` | API-based factories                                                                         |
| Widget plugin API   | `packages/widget-plugin-api`       | Declarative server `WidgetPlugin` + `UiPlugin` types shared by worker, UI, and plugins      |
| Widget plugin build | `packages/widget-plugin-build`     | `total-report-widget-plugin build`: esbuild (server) + Rsbuild Module Federation (UI) → zip |
| Default plugins     | `plugins/*`                        | `text`, `unique-test-status-counts`, `status-dynamics`, `status-transitions` widget plugins |

## Data flow (OpenAPI-first)

```
core-schema (tables) → core-contract/openapi/openapi.yaml → Hey API generate → core-service / core-ui / test
```

Never implement API shapes only in `core-service` or tests — edit the OpenAPI YAML in `core-contract` first, then `pnpm generate`.

## Domain model (short)

- **Launch** — a test run session; contains test entities. Launches, tests, and artifacts can carry attributes.
- **Test entity** — `setup` | `test` | `teardown`; has name, timestamps, status, test case id, and parameter hashes. `behavior` is the behaviors path (product area). `codeRef` is where the test lives in source.
- **Test step** — sub-steps within a test entity.
- **Status / status group** — predefined outcome taxonomy (seeded).
- **User** — email/password auth; must be active **and** email-verified to call protected APIs.

Business context: `docs/motivation.md`. Launch requirements: `docs/developers/launches.md`. Test requirements: `docs/developers/tests.md`. Status requirements: `docs/developers/statuses.md`. Attribute requirements: `docs/developers/attributes.md`. UUIDv7 requirements: `docs/developers/uuidv7.md`. Other domain reference: `docs/features/`.

## Commands

```shell
pnpm install          # from repo root
pnpm dev              # DB + widget-worker (Docker) + migrator + core-service + core-ui
pnpm build
pnpm test             # Docker test stack + integration tests
```

Per-package: `pnpm --filter @total-report/core-service dev`, etc. `widget-worker` dev builds and runs its production Docker image (`dev.docker-compose.yml`, profile `worker`).
Contract codegen: `pnpm --filter @total-report/core-contract generate`

## Where to change what

| Task                  | Start here                                                                                                                                                                                                               |
| --------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| New API endpoint      | `packages/core-contract/openapi/openapi.yaml` → `pnpm generate` → `apps/core-service/src/routes/` + `db/` → wire in `index.ts`                                                                                           |
| DB table/column       | `packages/core-schema/src/schema.ts` (tables + `report.view(...)` if plugins should read it) → `apps/core-schema-migrator` (`pnpm generate` / `migrate`)                                                                 |
| Auth / access rules   | `apps/core-service/src/middleware/auth.ts`, `utils/user-access.ts`                                                                                                                                                       |
| UI data fetching      | `apps/core-ui/src/hooks/api/` (wraps `src/lib/api-client.ts` + generated React Query options)                                                                                                                            |
| UI pages              | `apps/core-ui/src/routes/`                                                                                                                                                                                               |
| UI components         | `apps/core-ui/src/components/ui/` (shadcn-style), `src/containers/` (feature blocks)                                                                                                                                     |
| UI host primitives    | `containers/list-filters`, `containers/list`, `containers/detail`; first dashboard slot `launch-overview` (`components/host/dashboard-slot.tsx`). Dashboards and plugins: `docs/motivation.md`                           |
| Integration test      | `test/tests/{domain}/` — use `test/tools/auth.ts` + `core-entities-generator`                                                                                                                                            |
| New test factory      | `packages/core-entities-generator/src/`                                                                                                                                                                                  |
| Dashboard widget type | New plugin under `plugins/` (copy `plugins/text`); contract in `packages/widget-plugin-api`. Model: `docs/features/10-dashboards.md#plugins`                                                                             |
| Plugin runtime        | `apps/widget-worker/src/` (DB queue, per-plugin PG roles/schemas, `worker_threads`); `apps/core-service/src/plugins/` (upload + static UI serving); `apps/core-ui/src/plugins/` (Module Federation runtime + registries) |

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
- Protected routes require `Authorization: Bearer <accessToken>`; public: `/healthcheck`, `/openapi`, `/v1/auth/*`, `/v1/plugins/*/*/ui/*`.
- Tests assert via `@total-report/core-contract` types/clients, not service internals.
- Never commit without explicit user approval.
