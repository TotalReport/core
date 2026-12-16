# Dashboards & plugins — design notes

> Captured from an early implementation spike that was **reverted**, then largely re-landed.  
> **Shipped behavior** is documented in [`../features/10-dashboards.md`](../features/10-dashboards.md) (dashboards, **widgets**, **variables**, `${var}`, recalc, built-in `text` + `unique-test-status-counts`).  
> Keep this file for historical context and plugin/compute ideas not yet in the feature doc.  
> Complements the shorter product principle in [`plugin-model.md`](./plugin-model.md).  
> Terminology note: early notes said “visualization”; the product name is **widget** (ReportPortal-aligned).

## Goal

Teams compose reporting workspaces: many **dashboards** (e.g. one per release), each a grid of **widgets** backed by **TypeScript plugins** (server compute + React UI).

## Core model

### Dashboard

- Free-form **variables**: `Record<string, unknown>` (e.g. `{ "launchIds": ["…"] }`).
- Shared by all widgets on that dashboard.
- Shipped behavior: changing variables **does** auto-recalc (see feature doc); this note originally assumed explicit-only.

### Widget (was “visualization” in the spike)

- Plugin instance: `pluginId` / `typeId`, optional title, **config** (JSONB), layout (`priority` + `w`/`h`; see shipped model in features/10-dashboards.md).
- Calculation lifecycle: `idle | pending | running | ready | failed`.
- Persisted **result** (JSONB) + `calculatedAt` + optional `calculationError`.
- Recalc on demand (per tile or recalculate-all), plus auto on variables/config change.

### IDs

- Prefer client-provided **UUIDv7** for dashboard / visualization rows (same pattern as launches/tests/steps).

## Plugin shape

Dual entrypoints:

1. **Manifest** — `id`, `name`, `version`, `description`.
2. **Compute** (Node, loaded by `core-service`) — heavy work, writes result via host.
3. **UI** (React, loaded by `core-ui`) — renders stored result; exposes Recalc.

Suggested SDK helpers: `defineDashboardPlugin`, shared types (`CalculationStatus`, config/result shapes).

### Compute context (preferred)

```ts
type ComputeContext = {
  config: VisualizationConfig; // already resolved — see variables below
  db: /* schema-aware Drizzle handle */;
};
```

- **Do not** pass the raw dashboard variable bag into compute.
- UI props can receive stored (unresolved) `config` + `result` + status; not necessarily the variable bag.

### Data access

- **Inject shared Drizzle `db`** from the host (one pool), not a connection string per plugin.
- Prefer a **SELECT-limited DB role** for plugins in production.
- Plugins import table defs from `@total-report/core-schema/schema` and query helpers from a single place (e.g. `@total-report/core-schema/orm` re-exports) to avoid duplicate `drizzle-orm` type identities in the monorepo.
- Avoid DTO/DAO facades unless they pull real weight; raw read queries are fine for trusted in-process plugins.
- UI stays on the **typed API client** (`core-contract`), never DB.

## Dashboard variables → config (`${var}`)

Host resolves references **before** calling compute. Store unresolved config in DB.

| Form | Behavior |
|------|----------|
| `"${launchIds}"` (whole string, optional whitespace) | **Typed** substitution (arrays/objects/numbers stay typed) |
| `"Release ${name}"` | String interpolation |
| `"$${name}"` / `$$` | Escape → literal `${name}` / `$` |
| Unknown name | Fail the calculation with a clear error |

No expressions in v1 (`${a+1}`, indexing, etc.).

Example viz config: `{ "launchIds": "${launchIds}", "statusId": "PW" }` with dashboard variables `{ "launchIds": ["…"] }`.

## Host sketch

- **Registry**: allowlist of packages at startup (config later); load compute modules in-process.
- **Recalc worker**: in-process async queue for MVP (no Redis/Bull required at first); timeout; set status running → ready/failed.
- **API** (contract-first): dashboard CRUD, visualization CRUD, recalculate / recalculate-all, list plugins.
- **UI**: dashboard list/detail, variables JSON editor, grid, plugin tile chrome.

Reference plugin idea: **warnings-summary** — count tests with passed-with-warning (or configurable `statusId`) for resolved `launchIds`.

## Isolation & trust (later)

- MVP: **trusted** in-process plugins (team-authored / allowlisted).
- Later: Docker sidecars + iframe UI + self-registration if untrusted/marketplace code is needed.
- Marketplace, remote install, sandboxed plugins: **out of MVP**.

## Schema sketch

```text
dashboards
  id uuid PK
  title
  variables jsonb
  created_timestamp / updated_timestamp

dashboard_visualizations
  id uuid PK
  dashboard_id → dashboards (cascade)
  plugin_id
  title?
  config jsonb
  layout_x/y/w/h
  calculation_status enum
  calculated_at?
  result jsonb?
  calculation_error?
```

Wire format: timestamps as ISO **strings** in the API (JSON); `Date` only inside DAO/DB layers.

## Anti-patterns

- Compute calling HTTP for bulk reporting data — use `ctx.db`.
- Compute reading dashboard `variables` directly — use resolved `config` only.
- Plugins importing `core-service` internals from UI.
- Auto-recalc on every variable keystroke (explicit recalc is clearer for expensive jobs).
- Full sandbox/marketplace before one working trusted plugin path.

## Suggested MVP when re-implementing

1. Schema + contract + DAO/routes for dashboards & visualizations + recalc.
2. `@total-report/plugin-sdk` + `${var}` resolver + one reference plugin.
3. Host registry + recalc worker + `ctx.db`.
4. Minimal UI: list, detail, variables editor, one tile, recalc.
5. Docs: authoring guide; optional read-only DB role.
