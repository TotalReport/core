# Feature: Saved filters

A saved filter is a named set of criteria for tests, launches, or issues, referenced by its id. Its `type` is `tests`, `launches`, or `issues`, and defaults to `tests`. See [Launches](../developers/launches.md), [Tests](../developers/tests.md), and [Attributes](../developers/attributes.md). The type cannot be changed after creation. Links such as `/tests?savedFilterId=…`, `/launches?savedFilterId=…`, and `/issues?savedFilterId=…` stay short even when the filter contains thousands of ids. All users with access to the report can read saved filters.

## Criteria

Criteria are evaluated against current data on every read. All specified criteria are combined with AND. Every type supports:

- `ids` — up to 100,000 ids of the corresponding records, stored inside the saved filter. Tests and launches use UUIDs; issues use tracker keys. Use ids to keep a fixed set. Ids of deleted records are ignored, and an empty array matches nothing.
- `name~cnt` — text contained in the name.

### Tests

- `attributes`, `launchAttributes` — test and launch attributes; all listed attributes must match. See [Attributes](../developers/attributes.md).
- `entityTypes`, `launchId`, `issueId`, `statusIds`, `testCaseId`, `parametersHash`, `externalParametersHash`.
- `uniqueness` — `none`, `params`, or `overall`.

### Launches

- `attributes` — launch attributes; all listed attributes must match. See [Attributes](../developers/attributes.md).

### Issues

- `closed` — `true` for closed issues, `false` for open issues.
- `severity` — issue severity.
- `launchId` — issues reproduced on a test in this launch.

An empty `filter` object matches all records of the saved filter's type.

## API

- `POST /v1/saved-filters` — create with `name`, `filter`, an optional `type`, and an optional client-provided UUIDv7 `id`. The server generates a UUIDv7 when the client omits `id`. See [UUIDv7](../developers/uuidv7.md).
- `GET /v1/saved-filters` — list summaries without criteria, newest first. Accepts `type`, `widgetId`, `limit`, and `offset`.
- `GET /v1/saved-filters/{id}` — read the saved filter and its criteria.
- `PATCH /v1/saved-filters/{id}` — change the name or replace the criteria.
- `DELETE /v1/saved-filters/{id}` — delete the saved filter.
- `GET /v1/tests?savedFilterId=…`, `GET /v1/launches?savedFilterId=…`, `GET /v1/issues?savedFilterId=…` — apply the saved criteria together with any other query filters. For tests, the saved uniqueness applies unless the request specifies `uniqueness`. A missing saved filter returns 404. Applying a saved filter to a different type returns 400.

Saved filters created by people persist until deleted.

## Widget calculations

Each plugin calls the API as its own plugin user. A plugin can create saved filters and delete its own. Saved filters created during `compute` belong to that widget and calculation; the widget id is available as `ctx.widgetId`.

When a calculation succeeds, its saved filters replace the widget's previous saved filters together with the widget data. While a recalculation runs, and after a failed or superseded calculation, the previous widget data and its saved filters remain available. Filters from failed or interrupted calculations are removed. Deleting a widget or its dashboard deletes the widget's saved filters.

## UI

The Tests, Launches, and Issues pages show the active saved filter by name. A filter with stored ids shows how many ids it contains. The Saved filter control lists the 100 most recent saved filters of that page's type and accepts a saved filter id. Additional filters can narrow the results. If the saved filter no longer exists or applies to another type, the page reports the problem.
