# Feature: Errors

A test and each of its steps can record several errors. Parallel assertions produce one verdict and more than one error.

| Field              | Role                                                                              |
| ------------------ | --------------------------------------------------------------------------------- |
| `id`               | Client UUIDv7. The same id again is 409. See [UUIDv7](../developers/uuidv7.md).   |
| `testId`           | Parent test.                                                                      |
| `stepId`           | Optional. Null is a test-level error. When set, the step must belong to `testId`. |
| `name`             | Short label.                                                                      |
| `message`          | Plain text, max 64 KiB. Empty is allowed. Not Markdown.                           |
| `createdTimestamp` | Client time. Lists sort by this, then id.                                         |
| `createdByUserId`  | User who recorded the error.                                                      |
| `updatedTimestamp` | Server time when the error was stored.                                            |
| `updatedByUserId`  | User who recorded the error.                                                      |

Errors are not linked to issues. On the test page, test-level errors sit with the issue descriptions. Step errors sit on the step.

Finding errors requires `testId` or `stepId`. A find by `testId` returns test-level and step-level errors.
