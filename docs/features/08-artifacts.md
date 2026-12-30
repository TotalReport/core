# Feature: Artifacts

Tests can carry **artifacts**: typed JSON payloads that plugins search and compare across runs. Artifacts are not file attachments. Attachments (screenshots, archives) are a separate feature stored outside the database (see [`09-attachments.md`](./09-attachments.md)).

## Why not attributes or attachments

- **[Attributes](../developers/attributes.md)** are short `key=value` labels for filtering launches, tests, and artifacts. They are not a place for benchmark numbers or structured documents.
- **Attachments** (future) are opaque files. Plugins cannot query or compare them as data.

An artifact is a validated JSON object, stored in Postgres, with its own attributes so plugins can find it without walking through tests first.

## Artifact types

A type is a declared contract: a slug `id`, a human `title`, and a JSON Schema. The catalog starts empty. Teams create types for concrete uses (for example `tinybench` or `page-load`), not generic kinds like `number` or `json`.

- Schema is fixed after create. Title can change.
- Schema root `type` must be `object`. Remote `$ref` is rejected.
- Delete fails while any artifact still references the type.

## Artifacts

Each artifact row:

| Field              | Role                                                                                 |
| ------------------ | ------------------------------------------------------------------------------------ |
| `id`               | Client-provided UUIDv7. Same id again is 409. See [UUIDv7](../developers/uuidv7.md). |
| `testId`           | Parent test (cascade delete).                                                        |
| `typeId`           | Declared type; plugin search key.                                                    |
| `name`             | Label on the test details page. Not a search filter.                                 |
| `payload`          | JSON object validated against the type schema (max 64 KiB).                          |
| `attributes`       | Labels on this artifact only. See [Attributes](../developers/attributes.md).         |
| `createdTimestamp` | Server time; list order is newest first.                                             |

Artifacts and artifact types record their creation time, creator, last update time, and last updater. See [Users](./13-users.md#creation-and-update-metadata).

Repeats are allowed: the same test may store many rows with the same `typeId` and `name`. The API stores every one. A plugin that wants a single point averages them.

## API

```
POST /v1/artifact-types
GET  /v1/artifact-types
GET  /v1/artifact-types/{id}
PATCH /v1/artifact-types/{id}   # title only
DELETE /v1/artifact-types/{id}

POST /v1/test-artifacts
GET  /v1/test-artifacts?typeId=tinybench&attr=bench=parse
GET  /v1/test-artifacts?testId=<uuid>
GET  /v1/test-artifacts/{id}
DELETE /v1/test-artifacts/{id}
```

Search filters (`typeId`, `testId`, repeated `attr`) are AND-ed. Artifact `attr` filters only match artifact attributes, not launch or test attributes. See [Attributes](../developers/attributes.md).

Each list/read item includes `launchId`, `testCaseId`, and `testStartedTimestamp` from the parent test so a plugin can place the row without a second request.

## Plugin usage

```
GET /v1/test-artifacts?typeId=tinybench&attr=bench=parse&limit=20
```

Returns the newest matching measurements. The plugin reads fields defined by that type's schema and may average repeats.
