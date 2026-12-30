# Feature: Behaviors

Tests can declare a **behaviors** path — a slash-separated ancestry used to browse covered product areas, separate from where the test lives in source. A behaviors tree is the usual way large test-reporting tools group tests by product area. The path is one string, so a team can use more than three segments.

Example: `Checkout/Cart`.

## Shape

- Optional on create; omit or `""` means no behaviors path (appears as a **root-level leaf** in the behaviors tree).
- Stored and returned as a normalized string (no leading/trailing `/`).
- Segments: 1–128 characters each, at most 16 segments, total ≤ 1024 characters.
- Segments **must not contain `/`** and must not be empty (`Checkout//Cart` is rejected).

## vs other fields

| Field                           | Role                                                                |
| ------------------------------- | ------------------------------------------------------------------- |
| `name`                          | Leaf label / display name                                           |
| `behavior`                      | Product taxonomy for the Behaviors page                             |
| `testCaseId` / parameter hashes | Same logical test across launches — **not** derived from `behavior` |

Code location uses `language` and `codeRef` (see [`07-code-ref.md`](./07-code-ref.md)), not this field.

## Tree API

`GET /v1/tests/behaviors` returns **one level** of children for a filtered test set:

- Same filters as `GET /v1/tests` ([attributes](../developers/attributes.md), `launchId`, statuses, …) except `distinct` — **no** pagination.
- **Always unique**: `uniqueness` is required conceptually (`params` | `overall`, default **`params`**). There is no “show all duplicates” mode.
  - `params` — one row per `(testCaseId, parametersHash)` (+ entity type); latest finished wins.
  - `overall` — also includes `externalParametersHash` in the key.
- `behaviorPrefix` (optional, default `""`) — parent path to expand.
- Response: flat `nodes` — `branch` (next segment + status rollups) and `test` (leaves whose path equals the prefix). Branch counts use the same uniqueness rules as leaves. A test node includes `entityType`, `startedTimestamp`, and `attributes` sorted by label (`key=value`, or the bare value when there is no key).

UI loads the root first, then expands branches by calling again with that node’s `behavior` as `behaviorPrefix`.
