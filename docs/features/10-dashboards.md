# Feature: Dashboards

Dashboards are **customizable pages** made of **widgets**. Each widget keeps a **persisted calculation result**. Opening a dashboard never recalculates widgets; recalc is explicit (per widget or whole dashboard) or triggered by variables/config changes.

The product intent for dashboards and plugins is in [`../motivation.md`](../motivation.md). This feature doc is the shipped model.

## Domain model

### Dashboard

| Field | Role |
|-------|------|
| `id` | Client-provided UUID (prefer UUIDv7) |
| `title` | Display name |
| `variables` | Free-form JSON shared by all widgets (e.g. `{ "launchIds": ["…"] }`) |
| `createdTimestamp` / `updatedTimestamp` | Audit |

Changing **variables** (not title-only rename) triggers a full dashboard recalc. Widgets may reference variables with `${name}` in their config; the host resolves those only when calculating.

### Dashboard widget type (catalog)

Stable slug catalog. Every type comes from a plugin (see [Plugins](#plugins)):

| Field | Role |
|-------|------|
| `id` | Slug (`text`, `unique-test-status-counts`) |
| `title` | Human label |
| `configSchema` | JSON Schema for widget `config` |
| `dataSchema` | JSON Schema for persisted `data` |
| `pluginId` | Plugin that registers the type |
| `createdTimestamp` | When the type row was created |

The catalog lists only types whose plugin is loaded. Creating or recalculating a widget whose plugin is not loaded returns 409.

### Dashboard widget (instance)

| Field | Role |
|-------|------|
| `id` | Client-provided UUID |
| `typeId` | Catalog type |
| `title` | Tile title (optional; empty hides title, shows calc date only) |
| `config` | Unresolved config (may contain `${var}`) |
| `priority` | Gap-based order rank (lower = higher on page); move uses midpoint / rebalance |
| `layoutW` / `layoutH` | Width in 12-col desktop units (1–12); `layoutH` is **minimum** height in row units (tile grows with content). Responsive grid: 1 → 6 → 12 cols |
| `disabled` | Skipped by recalculate-all; still shown greyed |
| `calculationStatus` | `idle` \| `pending` \| `running` \| `ready` \| `failed` |
| `isCalculating` | Derived: pending or running |
| Timestamps | `created`, `calculationRequested`, `calculationStarted`, `calculated` |
| `data` | Persisted result (null until first successful calc) |
| `calculationError` | Set on failure |

## Variable resolution (`${var}`)

Resolved **before** compute on the server; unresolved config stays in the DB.

- Whole-string `"${launchIds}"` → typed substitution (arrays/objects stay typed)
- Interpolation in longer strings (e.g. `"Release ${name}"`)
- `$${name}` / `$$` escapes to literal `${name}` / `$`
- Unknown name fails that widget’s calculation
- Identifier names only (`[a-zA-Z_][a-zA-Z0-9_]*`); no expressions, indexing, or property access
- Substituted values are **not** re-resolved (a variable value containing `${x}` stays literal)
- Reserved names (`__proto__`, `constructor`, `prototype`) are rejected; lookups use own keys only
- Config walk depth and string length are capped to limit abuse

## Auto-recalc triggers

| Change | Recalc |
|--------|--------|
| Dashboard `variables` | All non-disabled widgets |
| Dashboard title only | None |
| Widget `config` | That widget (if not disabled) |
| Widget title / layout / disabled only | None |
| Widget create | That widget (if not disabled) |

Manual recalculate (per widget / whole dashboard) remains available.

## Default widget types

Each type below is its own default plugin under `plugins/`, with the same id as the type.

### `text`

- Title: optional; empty hides the title and shows only the calc date in the tile header
- Config: `{ "content": "…" }` — Markdown (may include `${var}`)
- Data: `{ "content": "…" }` — resolved Markdown rendered with sanitized GFM in the UI
- Edit UI: title + Markdown textarea (not raw JSON)
- Recalc copies resolved content into data

### `unique-test-status-counts`

Counts unique tests matching a **test filter** (not launch-scoped):

- Config:
  - `entityTypes` — optional `beforeTest` \| `test` \| `afterTest`
  - `attributes` — AND-ed filters: bare `"release"` (tag) or `{ "key"?, "value" }` (same as test list)
  - `uniqueness` — `params` (default) or `overall`
- Data: `{ attributes, uniqueness, entityTypes, counts }` — filter fields are the **resolved** snapshot from calc time; `counts` is `{ entityType, statusGroupId, statusId, count }[]`
- UI drill-down links prefer the resolved filters in `data` (so links match the numbers). Live `${var}` resolve from current dashboard variables is only a fallback for legacy payloads.

## Recalc

- In-process async queue in `core-service` (no Redis in v1)
- Also triggered automatically (see Auto-recalc triggers)
- `POST /v1/dashboards/{id}/widgets/{widgetId}/recalculate`
- `POST /v1/dashboards/{id}/recalculate` — all non-disabled widgets
- Timeout and clear error message on failure

## API surface

- `/v1/dashboard-widget-types`
- `/v1/dashboards` (+ detail with nested `widgets`)
- `/v1/dashboards/{id}/layout`
- `/v1/dashboards/{dashboardId}/widgets` (+ recalc)

Contract-first: edit OpenAPI, then generate.

## Layout

- No absolute X/Y. Widgets flow by `priority ASC` on a CSS grid (`items-start` so neighbors do not stretch each other).
- Breakpoints: 1 column (mobile), 6 (tablet), 12 (desktop). Span is `min(layoutW, columns)`.
- `layoutH` sets minimum height; content (e.g. status counts) can grow the tile.
- Resize W/H via tile edge handles; reorder via Move up/down (`POST .../widgets/{id}/move`).
- New widgets append at `max(priority) + 1000`. Moves use neighbor midpoints; full-dashboard rebalance to `1000, 2000, …` when no integer remains between neighbors.

## UI

- List: create / filter / open / delete
- Detail: variables editor, add widget, responsive CSS grid, Recalc / Move / Disable / Delete per tile
- Renderers and editors come from plugin UIs, keyed by `typeId`. A type without a renderer shows its data as JSON; a type without an editor edits config as JSON
- Plugins page (sidebar footer): upload, install, retry, uninstall

## Plugins

A plugin adds widget types: server-side compute plus an optional UI. Plugins are trusted and run in-process in `core-service`. Any active, verified user may manage them.

### Package

A plugin is a zip built by `total-report-plugin build` (`packages/plugin-build`) from a folder with `manifest.json`, `src/server.ts`, an optional `src/ui.tsx`, and optional `migrations/`:

| Entry | Role |
|-------|------|
| `manifest.json` | `{ id, name, version, apiVersion: 1, description? }`. `id` matches `^[a-z][a-z0-9-]{0,47}$`; `version` is semver |
| `server.js` | ESM bundle; default export is a `ServerPlugin` (`@total-report/plugin-api`) |
| `ui/` | Module Federation remote exposing `./plugin` (a `UiPlugin`), with `ui/mf-manifest.json` |
| `migrations/NNNN_name.sql` | Plain SQL, applied in order inside the plugin schema |

The plugin bundles its own dependencies. `react`, `react-dom`, `@tanstack/react-query`, and `@total-report/plugin-api` are shared singletons provided by the host.

### Lifecycle

| Hook | When |
|------|------|
| `onload(ctx)` | Every load: service start, install, upgrade. The only place to register widget types (`ctx.registerWidgetType`) |
| `onunload()` | Every unload. Registrations are disposed after it |
| `onInstall(ctx)` | Once, after the first successful load |
| `onUpgrade(ctx, { fromVersion, toVersion })` | Once per version change, after the new version loads |
| `onUninstall(ctx)` | Once, before the plugin schema is dropped |

Hooks get `ctx.database` (SQL scoped to the plugin schema), `ctx.api` (a `PluginApiClient` over the public API), and `ctx.logger`. Install, upgrade, and uninstall take effect without a restart.

### States

`installing` → `installed`; `upgrading` → `installed`; `uninstalling` → removed (or `uninstalled` for a default plugin); any job → `failed` with `error`.

- Jobs run one at a time in an in-process queue and resume after a restart.
- A failed install drops the schema it created. A failed upgrade restores the previous version.
- Retry reinstalls from the stored package.

### Storage

Each plugin owns the Postgres schema `plugin_<id>` (hyphens become underscores). Applied migrations are tracked in its `schema_migrations` table with a checksum. Pending migrations run in one transaction.

### Default plugins

The service installs the zips found in `PLUGINS_DEFAULT_DIR` (the Docker image sets it; in dev it falls back to the repo `plugins/` folder). A newer bundled version upgrades an installed default plugin. An uninstalled default plugin stays uninstalled and can be installed again from the bundled copy.

### Uninstall

`GET /v1/plugins/{id}/uninstall-impact` lists the widget types, dashboards, and widget count that uninstalling deletes. `DELETE /v1/plugins/{id}` unloads the plugin at once, then a background job deletes its widgets and widget types, runs `onUninstall`, and drops its schema.

### API

- `GET /v1/plugins`, `POST /v1/plugins` (multipart `file`; installs a new plugin or upgrades to a newer version)
- `GET /v1/plugins/{id}`, `DELETE /v1/plugins/{id}`
- `POST /v1/plugins/{id}/install` — reinstall a default plugin or retry a failed one
- `GET /v1/plugins/{id}/uninstall-impact`
- `GET /v1/plugins/{id}/{version}/ui/*` — public static files of the loaded plugin UI

Environment: `PLUGINS_DEFAULT_DIR`, `PLUGINS_CACHE_DIR` (extracted packages; default under the OS temp directory), `PLUGIN_MAX_UPLOAD_BYTES` (default 50 MB).

## Out of scope (this slice)

- Plugin marketplace / sandbox
- Project scoping
- Additional widget types (graphs, report tables)
- Separate worker process / Redis
- Grafana-style variable dropdown UI
- ReportPortal-style absolute drag canvas
