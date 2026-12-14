# Feature: Business path

Tests can declare a **business path** — a slash-separated ancestry used to browse covered product areas (not code structure).

Example: `Checkout/Cart`.

## Shape

- Optional on create; omit or `""` means no business path (appears as a **root-level leaf** in the business tree).
- Stored and returned as a normalized string (no leading/trailing `/`).
- Segments: 1–128 characters each, at most 16 segments, total ≤ 1024 characters.
- Segments **must not contain `/`** and must not be empty (`Checkout//Cart` is rejected).

## vs other fields

| Field | Role |
|-------|------|
| `title` | Leaf label / display name |
| `businessPath` | Business taxonomy for the Business tree UI |
| Correlation IDs / hashes | Same logical test across launches — **not** derived from `businessPath` |

A future **structure** tree (packages/classes/files) will use a separate field (e.g. `structurePath`), not this one.

## Tree API

`GET /v1/tests/business-tree` returns **one level** of children for a filtered test set:

- Same filters as `GET /v1/tests` (attributes, `launchId`, statuses, …) — **no** pagination.
- `businessPathPrefix` (optional, default `""`) — parent path to expand.
- Response: flat `nodes` — `branch` (next segment + status rollups) and `test` (leaves whose path equals the prefix).

UI loads the root first, then expands branches by calling again with that node’s `businessPath` as `businessPathPrefix`.
