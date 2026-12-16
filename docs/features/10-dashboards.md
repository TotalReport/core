# Feature: Dashboards

Dashboards are **customizable pages** made of **widgets**. Each widget keeps a **persisted calculation result**. Opening a dashboard never recalculates widgets; recalc is explicit (per widget or whole dashboard) or triggered by variables/config changes.

This complements the plugin product principle in [`../product/plugin-model.md`](../product/plugin-model.md). Early spike notes live in [`../product/dashboards-design-notes.md`](../product/dashboards-design-notes.md); this feature doc is the shipped model.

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

Stable slug catalog (seeded built-ins; plugins register later):

| Field | Role |
|-------|------|
| `id` | Slug (`text`, `unique-test-status-counts`) |
| `title` | Human label |
| `configSchema` | JSON Schema for widget `config` |
| `dataSchema` | JSON Schema for persisted `data` |
| `createdTimestamp` | When the type row was created |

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

## Built-in widget types (v1)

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
- Renderers registered by `typeId`; unknown types show JSON placeholder (plugin seam)

## Plugin readiness (not implemented yet)

- Widget types are a catalog with JSON Schemas
- Compute registry is keyed by `typeId` (`registerWidgetComputeFn`)
- UI renderers are keyed by `typeId`
- Trusted in-process plugins can later register both sides without changing the persistence model

## Out of scope (this slice)

- Plugin SDK / marketplace / sandbox
- Project scoping
- Additional widget types (graphs, report tables)
- Separate worker process / Redis
- Grafana-style variable dropdown UI
- ReportPortal-style absolute drag canvas
