---
title: Tests
description: Requirements, data model, API, and storage for tests and test steps
audience: developers
---

# Tests

A launch contains three types of test entity. Each type has the same functions. You can list, filter, count, and open test entities of each type. Each test entity can have steps, errors, attributes, and a history.

- `setup`: Preparation or a check before one or more tests. Examples are a sign-in or the creation of a customer.
- `test`: A check of the product behavior. An example is the placement of an order.
- `teardown`: Restoration or a check after one or more tests. An example is the removal of the customer that the setup made.

A failed `setup` can explain why one or more tests did not start. Some test runners cannot report which tests they expected to run. Some parameterized JUnit 5 tests are an example. In this condition, the failed `setup` is the only record that shows these tests are missing.

A failed `teardown` can leave shared data. This data can cause subsequent test entities in the same launch to fail.

Steps record the sequence of actions in one test entity. For the business value and use, refer to [Tests for users](../users/tests.md). For the launch boundary, refer to [Launches](./launches.md). For status groups and substatuses, refer to [Statuses](./statuses.md). For attributes, refer to [Attributes](./attributes.md). For client-generated IDs, refer to [UUIDv7](./uuidv7.md).

## Requirements

All subsequent changes must obey these requirements.

- **TEST-1:** Each test entity must belong to one launch only. Its type must be `setup`, `test`, or `teardown`. Users must be able to filter test entities by type. Thus, users can examine each type separately.
- **TEST-2:** The client must generate a UUID as the ID of each test entity and each test step. Thus, the client has this ID before it connects to the server. The client can use the ID in subsequent requests. For example, it can add steps, errors, artifacts, or attachments, or set the end time and status. Different test entities can have the same name. If the ID is in use, the server must reject the request and keep the stored record. Thus, a repeated request cannot duplicate or overwrite stored data.
- **TEST-3:** If the connection to Total Report fails, the test runner must be able to keep its requests. For example, it can keep them in a local file or log. When the connection operates again, the test runner must be able to send the same requests. The API must not make the test runner get a test ID or step ID from the server first.
- **TEST-4:** Test IDs and step IDs must follow [UUIDv7](./uuidv7.md).
- **TEST-5:** The client must be able to create a test entity while its execution is in progress. The client must be able to set `finishedTimestamp` and `statusId` later with a partial update. A test entity must have the two fields or neither field. Thus, each completed test entity has a status, and a test entity in progress has no status.
- **TEST-6:** `finishedTimestamp` must not be before `startedTimestamp`. The server must apply this rule to each creation and update. The rule also applies when an update changes only one of the two fields.
- **TEST-7:** The server must write a test entity in one atomic operation. If a creation or update fails, the server must not keep partial data.
- **TEST-8:** A test entity can have attributes. Those attributes must follow [Attributes](./attributes.md).
- **TEST-9:** The server must record the creation and update metadata. It must use the authenticated user and the server clock. An update must keep the initial creator and creation time.
- **TEST-10:** When the server deletes a test entity, it must delete its steps and other related data. This includes attachment files. The launch and its other test entities must stay unchanged.
- **TEST-11:** Only an authenticated, active identity can read or write test entities and test steps. A person must have a verified email. Through the API, a plugin user can only read test entities and test steps.
- **TEST-12:** Users must be able to filter test entities by launches. They can use launch IDs. For launch attributes, refer to [Attributes](./attributes.md).
- **TEST-13:** Each test entity must have a `testCaseId`. The server can calculate it from the test name. It must not depend on the launch.
- **TEST-14:** Each test entity must have a `parametersHash`. The server can calculate it from `parameters`. `parameters` and `parametersHash` must not depend on the launch or `testCaseId`.
- **TEST-15:** Each test entity must have an `externalParametersHash`. The server can calculate it from `externalParameters`. `externalParameters` and `externalParametersHash` must not depend on the launch, `testCaseId`, `parameters`, or `parametersHash`.
- **TEST-16:** Test lists must have these uniqueness modes:
  - `none` shows each execution as a separate test entity. It does not group by `testCaseId`.
  - `testCaseId` shows one row for each combination of type and `testCaseId`. It ignores `parametersHash` and `externalParametersHash`.
  - `params` shows one row for each combination of type, `testCaseId`, and `parametersHash`. It ignores `externalParametersHash`.
  - `overall` also includes `externalParametersHash` in the combination.

  In `testCaseId`, `params`, and `overall`, the list shows the test entity with the latest `finishedTimestamp` in each group. Test entities in progress come last. If two values are equal, the latest `startedTimestamp` and then the highest `id` come first. Thus, users can see each execution or one row for each test case. They can also select whether parameters and external parameters divide the groups.

- **TEST-17:** Each test step must belong to one test entity only. The client can create a test step while its execution is in progress. A test step must have `finishedTimestamp` and `isSuccessful`, or neither field. When the server deletes a test step, the parent test entity must stay unchanged.

## Data model

### Test entity

| API field                | Description                                                                                                                                                                           |
| ------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `id`                     | The UUID from the client. For UUIDv7, refer to [UUIDv7](./uuidv7.md). You cannot change it after creation.                                                                            |
| `launchId`               | The ID of the launch that contains the test entity. You cannot change it after creation.                                                                                              |
| `entityType`             | `setup`, `test`, or `teardown`. You cannot change it after creation.                                                                                                                  |
| `name`                   | The mandatory display name. Length: 1–256 characters.                                                                                                                                 |
| `startedTimestamp`       | The mandatory date and time when the test entity started.                                                                                                                             |
| `finishedTimestamp`      | The optional date and time when the test entity ended. Set it together with `statusId`. To clear it, set the two fields to `null` in an update.                                       |
| `statusId`               | The optional ID of the substatus. Set it together with `finishedTimestamp`.                                                                                                           |
| `parameters`             | An optional array of the parameters of the test entity. Each parameter has `name`, `type`, and `value`.                                                                               |
| `externalParameters`     | An optional second array of parameters. Its intended use is the global parameters of a test run. The client sends it with the test entity. It has the same structure as `parameters`. |
| `testCaseId`             | The UUID that identifies the same test in different launches. If the client does not send it, the server calculates a hash of `name`.                                                 |
| `parametersHash`         | The UUID hash of `parameters`. If the client does not send it, the server calculates it from `parameters`.                                                                            |
| `externalParametersHash` | The UUID hash of `externalParameters`. If the client does not send it, the server calculates it from `externalParameters`.                                                            |
| `attributes`             | An array of attributes of the test entity. For the shape and rules, refer to [Attributes](./attributes.md).                                                                           |
| `behavior`               | The behaviors path, with `/` between the parts. Maximum length: 1024 characters. Empty if the test entity has no behaviors path.                                                      |
| `language`               | The ID from the code language catalog. Mandatory if `codeRef` has a value. Empty if there is no code location.                                                                        |
| `codeRef`                | The source location in the notation of the language. Maximum length: 2048 characters. Empty if there is no code location.                                                             |
| `createdTimestamp`       | Read-only. The server time when the server stored the test entity.                                                                                                                    |
| `createdByUserId`        | Read-only. The ID of the user who created the test entity.                                                                                                                            |
| `updatedTimestamp`       | Read-only. The server time of the last update. At creation, it is equal to `createdTimestamp`.                                                                                        |
| `updatedByUserId`        | Read-only. The ID of the user who made the last update.                                                                                                                               |

`startedTimestamp` and `finishedTimestamp` give the time of the execution. `createdTimestamp` and `updatedTimestamp` give the time when the server stored and changed the record.

`parameters`, `externalParameters`, `testCaseId`, `parametersHash`, and `externalParametersHash` get their values at creation.

We recommend that clients keep parameter values out of `testCaseId`. Thus, a change of parameters does not look like a new test case. `codeRef` is the source location and is separate from `testCaseId`. If a test moves in the source code, the client can keep the same `testCaseId`.

### Test step

| API field           | Description                                                                                                |
| ------------------- | ---------------------------------------------------------------------------------------------------------- |
| `id`                | The UUID from the client. For UUIDv7, refer to [UUIDv7](./uuidv7.md). You cannot change it after creation. |
| `testId`            | The ID of the parent test entity. You cannot change it after creation.                                     |
| `name`              | The mandatory display name. Length: 1–256 characters.                                                      |
| `startedTimestamp`  | The mandatory date and time when the test step started.                                                    |
| `finishedTimestamp` | The optional date and time when the test step ended. Set it together with `isSuccessful`.                  |
| `isSuccessful`      | An optional boolean. Set it together with `finishedTimestamp`.                                             |
| `thread`            | The optional thread name. Maximum length: 256 characters.                                                  |
| `process`           | The optional process name. Maximum length: 256 characters.                                                 |
| `createdTimestamp`  | Read-only. The server time when the server stored the test step.                                           |
| `createdByUserId`   | Read-only. The ID of the user who created the test step.                                                   |
| `updatedTimestamp`  | Read-only. The server time of the last update.                                                             |
| `updatedByUserId`   | Read-only. The ID of the user who made the last update.                                                    |

## API

`packages/core-contract/openapi/openapi.yaml` is the primary reference for the API.

### Tests

| Method and path                   | Operation                          | Behavior                                                                                                          |
| --------------------------------- | ---------------------------------- | ----------------------------------------------------------------------------------------------------------------- |
| `POST /v1/tests`                  | `createTest`                       | Creates a test entity. `id`, `launchId`, `entityType`, `name`, and `startedTimestamp` are mandatory. Returns 201. |
| `GET /v1/tests`                   | `findTests`                        | Returns one page of results with `items` and `pagination`.                                                        |
| `GET /v1/tests/{id}`              | `readTest`                         | Returns one test entity. Returns 404 if the test entity does not exist.                                           |
| `PATCH /v1/tests/{id}`            | `patchTest`                        | Updates the name, timestamps, status, attributes, behavior, language, or `codeRef`.                               |
| `DELETE /v1/tests/{id}`           | `deleteTest`                       | Deletes the test entity and returns 204.                                                                          |
| `GET /v1/tests/counts/statuses`   | `findTestEntitiesCountsByStatuses` | Returns counts for each type, status group, and status.                                                           |
| `GET /v1/tests/attributes/keys`   | `findTestAttributeKeys`            | Returns the attribute keys that test entities use. See [Attributes](./attributes.md#suggestions).                 |
| `GET /v1/tests/attributes/values` | `findTestAttributeValues`          | Returns the attribute values that test entities use. See [Attributes](./attributes.md#suggestions).               |

`GET /v1/tests/behaviors` and `GET /v1/tests/packages` make the behaviors and packages trees from the same test entities.

### Test steps

| Method and path              | Operation        | Behavior                                                                           |
| ---------------------------- | ---------------- | ---------------------------------------------------------------------------------- |
| `POST /v1/test-steps`        | `createTestStep` | Creates a test step. `id`, `testId`, `name`, and `startedTimestamp` are mandatory. |
| `GET /v1/test-steps`         | `findTestSteps`  | Returns the test steps of one test entity. `testId` is mandatory.                  |
| `GET /v1/test-steps/{id}`    | `readTestStep`   | Returns one test step. Returns 404 if the test step does not exist.                |
| `PATCH /v1/test-steps/{id}`  | `patchTestStep`  | Updates the name, timestamps, `isSuccessful`, thread, or process.                  |
| `DELETE /v1/test-steps/{id}` | `deleteTestStep` | Deletes the test step and returns 204.                                             |

### Updates

If an update does not include a field, the field keeps its value. An empty update does not change the update metadata.

If an update includes `attributes`, the server replaces all attributes of the test entity. For the attribute update rules, refer to [Attributes](./attributes.md).

You cannot update `id`, `launchId`, `entityType`, `parameters`, `externalParameters`, `testCaseId`, `parametersHash`, or `externalParametersHash`.

### Listing and filtering

`GET /v1/tests` accepts these parameters:

- `limit` (default 10) and `offset`.
- `name~cnt`: Finds the text in the test name. The search ignores uppercase and lowercase. `%` and `_` are usual characters.
- `launchId`: Finds the test entities of this launch.
- `launchAttr`: Finds test entities by the attributes of their launch. You can repeat this parameter. For matching rules, refer to [Attributes](./attributes.md#filtering).
- `attr`: Finds test entities by their attributes. You can repeat this parameter. For matching rules, refer to [Attributes](./attributes.md#filtering).
- `entityTypes`, `statusIds`, `issueId`, `testCaseId`, `parametersHash`, and `externalParametersHash`.
- `uniqueness`: `none`, `testCaseId`, `params`, or `overall`. If you do not send it and you send `savedFilterId`, the server uses the mode of the saved filter. In other conditions, the default is `none`.
- `savedFilterId`: The ID of a saved filter of type `tests`. The server combines its criteria with the other filters through AND. If the saved filter does not exist, the server returns 404. If the saved filter has a different type, the server returns 400.

```http
GET /v1/tests?launchId=...&statusIds=FL&entityTypes=test&uniqueness=params
```

The server sorts the results by `finishedTimestamp` in descending order. Test entities in progress come last. Then the server sorts by `startedTimestamp` and `id` in descending order. In `testCaseId`, `params`, and `overall`, each group shows the test entity with the latest `finishedTimestamp`.

`GET /v1/tests/counts/statuses` accepts `launchId`, `entityTypes`, `attr` for test attributes, and `uniqueness`. The deprecated parameter `distinct=true` is equal to `uniqueness=overall`.

The server sorts the test steps of one test entity by `startedTimestamp` and then by `finishedTimestamp`.

## Storage

- `core.test_entities` stores the fields of test entities, the identity hashes, the parts of `codeRef`, and the creation and update metadata.
- `core.test_entity_attributes` connects a test entity to `core.attributes`. For attribute storage, refer to [Attributes](./attributes.md#storage).
- `core.test_entity_steps` stores test steps. When you delete a test entity, the database also deletes its test steps.
- When you delete a test entity, the database also deletes its related attribute links, errors, issue links, artifacts, and attachments. `TestsDAO.deleteById` first collects the references to the attachment files. Then it deletes the database rows in one transaction. Last, it deletes the attachment files.
- `report.test_entities`, `report.test_entity_attributes`, and `report.test_entity_steps` are read-only views for widget plugins. If you add a column for reports to a test entity or test step, show it in the related `report` view only when it contains no secrets.

## Implementation

- HTTP routes: `apps/core-service/src/routes/tests.ts` and `apps/core-service/src/routes/test-steps.ts`.
- Database access: `TestsDAO` in `apps/core-service/src/db/tests.ts`, `TestAttributesDAO` in `apps/core-service/src/db/test-attributes.ts`, and `TestStepsDAO` in `apps/core-service/src/db/test-steps.ts`.
- Default identity hashes: `createTestRoute` uses `MD5` from `object-hash` if the client does not send `testCaseId`, `parametersHash`, or `externalParametersHash`. The inputs are `name`, `parameters`, and `externalParameters`. If the client does not send an array of parameters, the input is `null`. An empty array gives a different hash. The sequence of parameters in the array also changes the hash.
- Creation and update metadata: `creationAudit` and `updateAudit` in `apps/core-service/src/db/audit.ts`.
- UI: `apps/core-ui/src/containers/tests-list/` and `apps/core-ui/src/containers/test-details/`. The shared test filters are in `apps/core-ui/src/containers/list-filters/test-entity-filters.tsx`.
- Integration tests: `test/tests/tests/` and `test/tests/test-steps/`.

To change the API for test entities or test steps, first update the OpenAPI contract. Then generate `core-contract` again. To change stored fields, update `packages/core-schema/src/schema.ts`. Then generate a migration with `core-schema-migrator`.

## TODO

These items are planned work. They are not available now. Before you change tests, read this section. This applies to developers and AI agents. Make sure that your decisions agree with the planned work. When you complete an item, record the result in the applicable sections above. Then remove the item from this list.

- **Remove the creation and update metadata from the tests list.** Do not show when and by whom each test entity was created and updated in `apps/core-ui/src/containers/tests-list/tests-list.tsx`. Keep this metadata on the details page.
- **Generate `testCaseId` from `codeRef`, then from `name`.** If the client does not send `testCaseId`, the server must calculate it from `codeRef` when `codeRef` has a value. If `codeRef` is absent, the server must calculate it from `name`. Now the server calculates `testCaseId` from `name` only. This changes `TEST-13`, the data model of `testCaseId`, and `createTestRoute`. A client can still send `testCaseId`. Thus, a move in the source code can keep the same `testCaseId`.
- **Put the full method signature in `codeRef`.** `codeRef` must include the parameter names and the parameter types. It must not include the parameter values. Thus, two methods with the same name and different parameters stay different. Some languages support overloading. This changes the notation of each `language`, the leaf label in the packages tree, and the clients that publish `codeRef`. Parameter values stay on `parameters`.
