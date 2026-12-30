---
title: Statuses
description: Requirements, data model, API, and storage for status groups and substatuses
audience: developers
---

# Statuses

A status shows how a test entity ended. The model has two levels. A status group gives the general result for totals and trends. A substatus gives the detailed result for investigation and history.

The API and the database call a substatus a test status (`test-statuses`, `test_statuses`). This page uses "substatus" for that record.

For the business value and use, refer to [Statuses for users](../users/statuses.md). For test entities, refer to [Tests](./tests.md).

## Requirements

All subsequent changes must obey these requirements.

- **STATUS-1:** There must be three status groups only: Passed, Failed, and Skipped. Thus, totals stay comparable between releases and installations.
- **STATUS-2:** Each substatus must belong to one status group only.
- **STATUS-3:** Each status group can contain more than one substatus. This includes the Passed and Skipped groups.
- **STATUS-4:** A test entity must refer to a substatus. Its status group must come from that substatus.
- **STATUS-5:** All types of test entity must use the same substatuses.
- **STATUS-6:** The ID of each status group and substatus must stay stable. Clients, saved filters, and widgets refer to these IDs.
- **STATUS-7:** Each installation must have the default substatuses. Thus, a client can use the same IDs on each installation.
- **STATUS-8:** A substatus must not be deleted while a test entity refers to it.
- **STATUS-9:** Users must be able to filter test entities by one or more substatuses.
- **STATUS-10:** Status counts must give the number of test entities for each substatus and identify its status group.
- **STATUS-11:** History and comparisons must keep the substatus. A change between two substatuses of the same group must stay visible.
- **STATUS-12:** Only an authenticated, active identity can read status groups and substatuses. A person must have a verified email. A plugin user can read them.

## Data model

### Status group

| API field          | Description                                                      |
| ------------------ | ---------------------------------------------------------------- |
| `id`               | The short ID of the status group. Maximum length: 4 characters.  |
| `title`            | The display name. Maximum length: 256 characters.                |
| `color`            | The display color in the format `#RRGGBB`.                       |
| `createdTimestamp` | The date and time when the seed process stored the status group. |

### Substatus

| API field          | Description                                                                                  |
| ------------------ | -------------------------------------------------------------------------------------------- |
| `id`               | The short ID of the substatus. Maximum length: 4 characters. The default IDs have 2 letters. |
| `groupId`          | The ID of the status group that contains the substatus.                                      |
| `title`            | The display name. Maximum length: 256 characters.                                            |
| `color`            | The display color in the format `#RRGGBB`.                                                   |
| `createdTimestamp` | The date and time when the seed process stored the substatus.                                |

Status groups and substatuses have separate sets of IDs. The same value can occur in the two sets. For example, `PS` is the ID of the Passed group and of the Passed substatus.

These records have no creator and no update metadata, because the seed process creates them.

### Default catalog

| Group `id` | Group `title` | Substatus `id` | Substatus `title`   | Use                                                                            |
| ---------- | ------------- | -------------- | ------------------- | ------------------------------------------------------------------------------ |
| `PS`       | Passed group  | `PS`           | Passed              | The test entity passed without problems.                                       |
| `PS`       | Passed group  | `PW`           | Passed with warning | The assertions passed, but logs, soft checks, or the server showed a problem.  |
| `FL`       | Failed group  | `FL`           | Failed              | A general failure.                                                             |
| `FL`       | Failed group  | `PB`           | Product bug         | A defect in the product.                                                       |
| `FL`       | Failed group  | `AB`           | Automation bug      | A defect in the test or the test framework.                                    |
| `FL`       | Failed group  | `SI`           | System issue        | A problem with the infrastructure, the environment, or an external service.    |
| `FL`       | Failed group  | `ND`           | No defect           | An expected failure, or a failure that is not a defect.                        |
| `FL`       | Failed group  | `TI`           | To investigate      | The cause is not known yet.                                                    |
| `SK`       | Skipped group | `SK`           | Skipped             | The team or the test runner deliberately skipped the test entity.              |
| `SK`       | Skipped group | `AR`           | Aborted             | The test framework, a timeout, or a failed dependency stopped the test entity. |

## API

`packages/core-contract/openapi/openapi.yaml` is the primary reference for the API.

| Method and path                   | Operation              | Behavior                                                                  |
| --------------------------------- | ---------------------- | ------------------------------------------------------------------------- |
| `GET /v1/test-status-groups`      | `findTestStatusGroups` | Returns all status groups in `items`.                                     |
| `GET /v1/test-status-groups/{id}` | `readTestStatusGroup`  | Returns one status group. Returns 404 if the status group does not exist. |
| `GET /v1/test-statuses`           | `findTestStatuses`     | Returns all substatuses in `items`.                                       |
| `GET /v1/test-statuses/{id}`      | `readTestStatus`       | Returns one substatus. Returns 404 if the substatus does not exist.       |

The lists have no filters and no pagination. The server sorts them by `createdTimestamp` in descending order. Records from one seed run can have equal timestamps. Thus, this sequence is not reliable.

The API has no operations to create, update, or delete status groups and substatuses.

### Substatus of a test entity

`POST /v1/tests` and `PATCH /v1/tests/{id}` set `statusId`. A test entity must have `statusId` and `finishedTimestamp` together. If only one of them has a value, the server returns 400.

To replace the substatus of a completed test entity, send only the new `statusId`. The server does not keep the previous value.

```http
PATCH /v1/tests/{id}
Content-Type: application/json

{ "statusId": "PB" }
```

`statusId` must refer to an existing substatus. The database foreign key enforces this rule. The server does not examine the ID before the write. Thus, an unknown ID causes a 500 response.

Launches have no status of their own. Test steps use the boolean `isSuccessful`.

### Filtering

`GET /v1/tests`, `GET /v1/tests/behaviors`, `GET /v1/tests/packages`, and saved filters of type `tests` accept `statusIds`. A test entity matches if its `statusId` is one of these IDs.

```http
GET /v1/tests?statusIds=PB&statusIds=SI
```

- There is no filter by status group. To filter by a group, send the IDs of all its substatuses.
- You cannot filter for test entities without a substatus.
- The server applies `statusIds` before `uniqueness`. In `testCaseId`, `params`, and `overall`, each result is the latest test entity that matches the filter. A later test entity with a different substatus does not remove it.

### Counts

`GET /v1/tests/counts/statuses` returns an array of `{ entityType, statusGroupId, statusId, count }`. For test entities in progress, `statusGroupId` and `statusId` are `null`. To get the total of a status group, add the counts of its substatuses. For the parameters of this operation, refer to [Tests](./tests.md#listing-and-filtering).

In `testCaseId`, `params`, and `overall`, this operation ranks test entities by `finishedTimestamp` and then by `id`, in descending order. `GET /v1/tests` uses a different sequence. The count operation puts test entities in progress first and ignores `startedTimestamp`.

Each branch in the behaviors and packages trees has `statusCounts`. This object maps each substatus ID to a count. The empty key `""` counts test entities in progress.

## Storage

- `core.test_status_groups` stores the status groups.
- `core.test_statuses` stores the substatuses. `group_id` is a mandatory foreign key to `core.test_status_groups`.
- `core.test_entities.status_id` is an optional foreign key to `core.test_statuses`. The table does not store the status group.
- The two foreign keys have no cascade. The database prevents the deletion of a referenced status group or substatus.
- `report.test_status_groups` and `report.test_statuses` are read-only views for widget plugins. Join `report.test_entities.status_id` to `report.test_statuses.id` to get the status group.

## Implementation

- Default catalog: `TEST_STATUS_GROUPS` and `DEFAULT_TEST_STATUSES` in `packages/core-schema/src/constants.ts`.
- Seed: `apps/core-schema-migrator/src/seed.ts`. It adds missing records. For an existing record, it updates only `title`. A new default substatus must be in the constants and in the seed list.
- HTTP routes: `apps/core-service/src/routes/statuses.ts`.
- Database access: `TestStatusGroupsDAO` in `apps/core-service/src/db/test-status-groups.ts` and `TestStatusesDAO` in `apps/core-service/src/db/test-statuses.ts`. `TestsDAO` in `apps/core-service/src/db/tests.ts` filters and counts test entities.
- Validation: `validateTimestampsAndStatus` in `apps/core-service/src/validations/validations.ts`.
- UI: `apps/core-ui/src/containers/test-status/`, `apps/core-ui/src/containers/test-statistics/`, and `apps/core-ui/src/lib/test-statistics-utils.ts`. The filter is in `apps/core-ui/src/containers/list-filters/test-entity-filters.tsx`.
- Widgets: `plugins/unique-test-status-counts`, `plugins/status-dynamics`, and `plugins/status-transitions`. `status-dynamics` and `status-transitions` use fixed lists of IDs to sort substatuses. Widget UIs can use `host.components.StatusCountsSection`.
- Integration tests: `test/tests/status-groups/`, `test/tests/statuses/`, `test/tests/test-entities/find-test-entities-counts-by-statuses.test.ts`, and `test/tests/test-entities/find-test-entities.test.ts`.

To change the API for statuses, first update the OpenAPI contract. Then generate `core-contract` again. To change stored fields, update `packages/core-schema/src/schema.ts`. Then generate a migration with `core-schema-migrator`.

## TODO

These items are planned work. They are not available now. Before you change statuses, read this section. This applies to developers and AI agents. Make sure that your decisions agree with the planned work. When you complete an item, record the result in the applicable sections above. Then remove the item from this list.

- **Let teams add custom substatuses.** A team must be able to add a substatus to one of the three status groups. The status groups stay fixed. Add creation and update metadata for substatuses that users create through the API. The seed process must keep custom substatuses. This change affects the API, the database, the `report.test_statuses` view, the UI, and the documentation. Widgets must show and sort custom substatuses correctly.
