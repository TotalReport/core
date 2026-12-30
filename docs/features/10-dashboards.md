# Feature: Dashboards

Dashboards are **customizable pages** made of **widgets**. Each widget keeps a **persisted calculation result**. Opening a dashboard never recalculates widgets; recalc is explicit (per widget or whole dashboard) or triggered by variables/config changes.

The product intent for dashboards and plugins is in [`../motivation.md`](../motivation.md). This feature doc is the shipped model.

## Domain model

### Dashboard

| Field                                   | Role                                                                         |
| --------------------------------------- | ---------------------------------------------------------------------------- |
| `id`                                    | Client-provided UUID (prefer UUIDv7). See [UUIDv7](../developers/uuidv7.md). |
| `title`                                 | Display name                                                                 |
| `variables`                             | Free-form JSON shared by all widgets (e.g. `{ "launchIds": ["…"] }`)         |
| `createdTimestamp` / `updatedTimestamp` | Audit                                                                        |

Dashboards and widgets record their creation time, creator, and last updater. Creating, editing, moving, resizing, or deleting a widget records an update on the dashboard. Uninstalling a plugin attributes the removal of its widgets to the user who requested the uninstall, or to the system for an automatic removal. Recalculation preserves the last editor and update time. See [Users](./13-users.md#creation-and-update-metadata).

Changing **variables** (not title-only rename) triggers a full dashboard recalc. Widgets may reference variables with `${name}` in their config; the worker resolves those only when calculating.

### Dashboard widget type (catalog)

Registered by installed widget plugins:

| Field              | Role                                                                                                       |
| ------------------ | ---------------------------------------------------------------------------------------------------------- |
| `id`               | Slug (`text`, `unique-test-status-counts`, `status-dynamics`, `status-transitions`, or custom plugin type) |
| `pluginId`         | Owning plugin (`core.plugins.id`)                                                                          |
| `title`            | Human label                                                                                                |
| `configSchema`     | JSON Schema for widget `config`                                                                            |
| `dataSchema`       | JSON Schema for persisted `data`                                                                           |
| `createdTimestamp` | When the type row was created                                                                              |

### Dashboard widget (instance)

| Field                 | Role                                                                                                                                           |
| --------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------- |
| `id`                  | Client-provided UUID (prefer UUIDv7). See [UUIDv7](../developers/uuidv7.md).                                                                   |
| `typeId`              | Catalog type                                                                                                                                   |
| `title`               | Tile title (optional; empty hides title, shows calc date only)                                                                                 |
| `config`              | Unresolved config (may contain `${var}`)                                                                                                       |
| `priority`            | Gap-based order rank (lower = higher on page); move uses midpoint / rebalance                                                                  |
| `layoutW` / `layoutH` | Width in 12-col desktop units (1–12); `layoutH` is **minimum** height in row units (tile grows with content). Responsive grid: 1 → 6 → 12 cols |
| `disabled`            | Skipped by recalculate-all; still shown greyed                                                                                                 |
| `calculationStatus`   | `idle` \| `pending` \| `running` \| `ready` \| `failed`                                                                                        |
| `isCalculating`       | Derived: pending or running                                                                                                                    |
| Timestamps            | `created`, `updated`, `calculationRequested`, `calculationStarted`, `calculated`                                                               |
| `data`                | Persisted result (null until first successful calc)                                                                                            |
| `calculationError`    | Set on failure                                                                                                                                 |

## Variable resolution (`${var}`)

Resolved **before** compute in `widget-worker`; unresolved config stays in the DB.

- Whole-string `"${launchIds}"` → typed substitution (arrays/objects stay typed)
- Interpolation in longer strings (e.g. `"Release ${name}"`)
- `$${name}` / `$$` escapes to literal `${name}` / `$`
- Unknown name fails that widget’s calculation
- Identifier names only (`[a-zA-Z_][a-zA-Z0-9_]*`); no expressions, indexing, or property access
- Substituted values are **not** re-resolved (a variable value containing `${x}` stays literal)
- Reserved names (`__proto__`, `constructor`, `prototype`) are rejected; lookups use own keys only
- Config walk depth and string length are capped to limit abuse

## Auto-recalc triggers

| Change                                | Recalc                        |
| ------------------------------------- | ----------------------------- |
| Dashboard `variables`                 | All non-disabled widgets      |
| Dashboard title only                  | None                          |
| Widget `config`                       | That widget (if not disabled) |
| Widget title / layout / disabled only | None                          |
| Widget create                         | That widget (if not disabled) |

Manual recalculate (per widget / whole dashboard) remains available.

## Default widget plugins

Bundled under `plugins/` and installed on startup by `widget-worker` if absent:

### `text`

- Title: optional; empty hides the title and shows only the calc date in the tile header
- Config: `{ "content": "…" }` — Markdown (may include `${var}`)
- Data: `{ "content": "…" }` — resolved Markdown rendered with sanitized GFM in the UI
- Edit UI: title + Markdown textarea (not raw JSON)
- Recalc copies resolved content into data

### `unique-test-status-counts`

Counts unique tests matching a **test filter** (not launch-scoped), queried over `report.test_entities`, `report.test_entity_attributes` joined to `report.attributes`, and `report.test_statuses`:

- Config:
  - `entityTypes` — optional `setup` \| `test` \| `teardown`
  - `attributes` — AND-ed filters: bare `"release"` (tag) or `{ "key"?, "value" }` (same as test list). See [Attributes](../developers/attributes.md).
  - `uniqueness` — `params` (default) or `overall`
- Data: `{ attributes, uniqueness, entityTypes, counts }` — filter fields are the **resolved** snapshot from calc time; `counts` is `{ entityType, statusGroupId, statusId, count }[]`
- UI drill-down links prefer the resolved filters in `data` (so links match the numbers).

### `status-dynamics`

Stacked area chart of unique test status counts across named **test filters**, left to right. Each named filter is counted independently (same uniqueness and attribute matching as `unique-test-status-counts`); identities are not matched between filters.

- Config: `{ "filters": [ … ] }` — ordered array, at least two items. Each item:
  - `name` — chart X-axis label
  - `entityTypes` — optional `setup` \| `test` \| `teardown`
  - `attributes` — AND-ed filters, same shape as `unique-test-status-counts`
  - `uniqueness` — `params` (default) or `overall`
- Data: `{ filters, statuses, statusGroups }` — each filter is the **resolved** snapshot (`name`, `attributes`, `uniqueness`, `entityTypes`, `counts`); `statuses` / `statusGroups` carry titles and colors for the chart
- UI: Apache ECharts stacked area, axis hover tooltip, PNG export, and a read-only data view table; drill-down uses the resolved filter for that point
- Edit UI: name, host test filter bar, reorder, add/remove (minimum two filters)

### `status-transitions`

Compares unique tests between two named **test filters**. The first filter is **from**, the second is **to**. Identities are matched with the same uniqueness keys as `unique-test-status-counts` (`params`: entity type + `testCaseId` + `parametersHash`; `overall` also includes `externalParametersHash`). Each identity is counted once per filter using the latest matching row.

- Config: `{ "filters": [ from, to ] }` — exactly two named filters, same item shape as `status-dynamics`. Both filters must use the same `uniqueness`.
- Data: `{ filters, statuses, statusGroups, transitions }` — `filters` is the **resolved** snapshot (`name`, `attributes`, `uniqueness`, `entityTypes`); `transitions` is `{ entityType, kind, fromStatusId, toStatusId, count, savedFilterId }[]` where `kind` is `unchanged` \| `changed` \| `appeared` \| `disappeared`
- Unchanged: same identity on both sides with the same status. Changed: same identity, different status, counted as directed `from → to`. Appeared: only on the to filter. Disappeared: only on the from filter.
- UI: expandable status-count list per entity type (same chrome as `unique-test-status-counts`), with Unchanged / Changed status / Appeared / Disappeared sections. Status titles and colors come from the snapshotted metadata. Each transition row highlights on hover and opens the Tests page with its [saved filter](./14-saved-filters.md). The saved filter contains the test from the **to** side, or from the **from** side for disappeared tests. Previously calculated data without saved filters gains these links after recalculation.
- Edit UI: From/To name and host test filter bar for each of the two filters. Changing uniqueness on either filter writes the same uniqueness to both.

## Widget plugins {#plugins}

Every widget type comes from a **widget plugin** package (`.zip` containing `manifest.json`, `server.js`, optional `migrations/*.sql`, and optional `ui/` Module Federation remote built by `@total-report/widget-plugin-build` against `@total-report/widget-plugin-api`).

Plugins record when they were first stored. An uploaded plugin records the user who first uploaded it as its creator. Upgrades, reinstalls, install requests, and uninstall requests record the requesting user. Default plugins installed automatically have no creator.

### Execution boundary (`apps/widget-worker`)

- `core-service` never executes plugin code or widget calculations. It validates uploaded packages, stores archives in `core.plugin_archives`, marks plugin jobs (`installing`, `upgrading`, `uninstalling`) and widget recalculations (`pending`) in Postgres, and serves extracted static UI assets under `/v1/plugins/{id}/{version}/ui/*`.
- `widget-worker` runs as a separate service/container connected as the restricted `widget_worker` Postgres role, wakes via `LISTEN plugin_jobs` and `LISTEN widget_calculations` (with polling fallback), and claims work with `FOR UPDATE SKIP LOCKED`.
- Inside `widget-worker`, each plugin runs in its own Node `worker_thread` (`env: {}`, `resourceLimits`). Calculations and lifecycle hooks are bounded by timeouts; a hung calculation terminates and respawns that plugin's worker thread without blocking `core-service` or other plugins.

### Database schemas and roles

- **`core` schema** — owns all application tables (`users`, `sessions`, `auth_providers`, `launches`, `test_entities`, `dashboards`, `plugins`, `plugin_archives`, …). Only `core-service` (and `core-schema-migrator`) has general access; `widget_worker` has narrow table/column grants on plugin, dashboard, and saved filter tables only, and zero access to auth/session tables.
- **`report` schema** — read-only SQL views over reporting tables in `core`, granted to role `report_reader`. Sensitive tables (`sessions`, `auth_providers`, `plugin_archives`) and secret columns (`users.password_hash`, `attachment_storages.settings`, `test_attachments.storage_key`) are omitted; `report.users` exposes only non-secret user columns (`id`, `type`, `email`, `name`, `plugin_id`, `is_active`, `is_email_verified`, `created_timestamp`, `updated_timestamp`).
- **`plugin_<id>` schema and role** — created per plugin on install (`pluginSchemaName(id)`). The role is a member of `report_reader`, owns only `plugin_<id>` (`search_path = plugin_<id>, report`, `statement_timeout = '30s'`), runs the plugin's SQL migrations, and backs `ctx.database` during `onInstall`, `onUpgrade`, `onUninstall`, and `compute`. Uninstalling a plugin deletes its widgets and widget types and drops `plugin_<id>` schema and role; uninstalled default plugins remain listed as `uninstalled` so they can be reinstalled.
- **Plugin user** — `widget-worker` creates or reactivates a `core.users` row with `type = plugin` on install, upgrade, startup, and uninstall retry. `plugins.user_id` is the live pointer used to mint a short-lived access token; `users.plugin_id` is the durable key. Compute reads that pointer and does not create users. `ctx.api` is available on hooks and `compute`. Plugin callers may `GET` the HTTP API and create and delete their own [saved filters](./14-saved-filters.md). Uninstall and a failed install deactivate the plugin user, clear `plugins.user_id`, and keep the user row. Reinstall of the same plugin id reactivates the same user id.

### UI remote (`apps/core-ui`)

- `PluginsProvider` syncs `GET /v1/plugins` with `@module-federation/runtime`, loading `./plugin` from each installed plugin's `uiManifestUrl` without a page reload and sharing `react`, `react-dom`, `@tanstack/react-query`, and `@total-report/widget-plugin-api` as singletons.
- A UI plugin registers widget renderers, custom config editors, and creation defaults keyed by `typeId`; types without a loaded UI renderer fall back to JSON display/editing.
- Host UI context exposes `host.components` (`StatusCountsSection`, `TestFilterBar`) and `host.navigate(path)` for in-app drill-down.

## API surface

- `/v1/plugins` (list, upload, read, install default, uninstall impact, uninstall, static UI files)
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

- Plugins page (`/plugins`): install `.zip`, upgrade, inspect uninstall impact, uninstall, reinstall default plugins
- Dashboards list: create / filter / open / delete
- Dashboard detail: variables editor, add widget, responsive CSS grid, Recalc / Move / Disable / Delete per tile
