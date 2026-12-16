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

Code location uses `codeLanguage` and `codePath` (see [`07-code-path.md`](./07-code-path.md)), not this field.

## Tree API

`GET /v1/tests/business-tree` returns **one level** of children for a filtered test set:

- Same filters as `GET /v1/tests` (attributes, `launchId`, statuses, …) except `distinct` — **no** pagination.
- **Always unique**: `uniqueness` is required conceptually (`params` | `overall`, default **`params`**). There is no “show all duplicates” mode.
  - `params` — one row per `(correlationId, argumentsHash)` (+ entity type); latest finished wins.
  - `overall` — also includes `externalArgumentsHash` in the key.
- `businessPathPrefix` (optional, default `""`) — parent path to expand.
- Response: flat `nodes` — `branch` (next segment + status rollups) and `test` (leaves whose path equals the prefix). Branch counts use the same uniqueness rules as leaves. A test node includes `entityType`, `startedTimestamp`, and `attributes` sorted by label (`key=value`, or the bare value when there is no key).

UI loads the root first, then expands branches by calling again with that node’s `businessPath` as `businessPathPrefix`.
