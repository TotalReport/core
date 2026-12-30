# Feature: Attachments

Tests can carry **attachments**: opaque files (screenshots, archives, logs) stored outside Postgres. Metadata lives in the database; bytes live in a configured storage backend.

Attachments are not artifacts. Artifacts are typed JSON for plugins to search and compare; attachments are files.

## Storage types (driver catalog)

A storage type is a **driver-owned** contract: stable `id` (e.g. `filesystem`), human `title`, and a JSON Schema for instance `settings`. Types are synced from the process driver registry on seed/startup. Operators do not create arbitrary types via API in v1.

v1 ships only `filesystem` with settings shape `{ "path": "/data/attachments" }`.

## Storages (instances)

Many configured instances may exist:

| Field            | Role                                                                               |
| ---------------- | ---------------------------------------------------------------------------------- |
| `id`             | Stable slug                                                                        |
| `typeId`         | Driver / type                                                                      |
| `settings`       | Validated against the type schema                                                  |
| `maxUploadBytes` | Max single-file size for this instance                                             |
| `enabled`        | `true` = eligible for new writes; `false` = drained (read-only for existing blobs) |
| `priority`       | Failover order; **lower is tried first**                                           |
| `skipOnError`    | On write failure, try the next candidate if `true`                                 |

Writes use an **ordered failover** chain among enabled stores (single copy per attachment—not replication). Env (`STORAGE_PATH`, `STORAGE_MAX_UPLOAD_BYTES`) seeds a `default` filesystem storage only when that row is absent.

## Attachments

Each attachment row:

| Field              | Role                                                  |
| ------------------ | ----------------------------------------------------- |
| `id`               | Client UUIDv7. See [UUIDv7](../developers/uuidv7.md). |
| `testId`           | Parent test (cascade delete)                          |
| `name`             | Display / filename                                    |
| `contentType`      | MIME                                                  |
| `sizeBytes`        | Size                                                  |
| `storageId`        | Which storage instance holds the blob                 |
| `storageKey`       | Key within that storage                               |
| `createdTimestamp` | Server time                                           |

Attachments and attachment storages record their creation time, creator, last update time, and last updater. The seeded `default` storage has no creator. See [Users](./13-users.md#creation-and-update-metadata).

### Filesystem keys (Git-style fan-out)

`storageKey` = `{shard}/{uuidWithoutHyphens}` where `shard` is the first two hex characters of SHA-256(attachment id). Files land under `{settings.path}/{storageKey}` so directories stay sparse.

## API

```
GET  /v1/attachment-storage-types
GET  /v1/attachment-storage-types/{id}

GET/POST       /v1/attachment-storages
GET/PATCH/DELETE /v1/attachment-storages/{id}

POST /v1/test-attachments          # multipart: id, testId, name, file
GET  /v1/test-attachments?testId=
GET  /v1/test-attachments/{id}
GET  /v1/test-attachments/{id}/content
DELETE /v1/test-attachments/{id}
```

Upload does not let the client pick a storage; the server selects via the failover chain. Download/delete resolve the row’s `storageId` even when that storage is disabled.
