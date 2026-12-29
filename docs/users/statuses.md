---
title: Statuses
description: Use status groups and substatuses to find warnings, classify failures, and track changes over time
audience: users
---

# Statuses

A status shows how a [before test, test, or after test](./tests.md) ended. All three types use the same statuses.

Each status has two levels:

- A **status group** gives the general result. There are three status groups: Passed, Failed, and Skipped.
- A **substatus** gives the detailed result in one status group. For example, **System issue** is a substatus in the Failed group.

Each completed test has one substatus. The substatus also sets the status group.

## Business value

### Send each failure to the correct people

The Failed group shows how many tests failed. Its substatuses show the cause of each failure. Thus, you can send product defects to developers and defects in the tests to automation engineers. You can also keep problems with the infrastructure apart from product defects.

### See warnings in passed tests

A test can pass and still show a problem. For example, the application can record an error in its log. **Passed with warning** keeps this test in the Passed group and makes the warning visible.

### Tell deliberate skips from stopped tests

A team can skip a test on purpose. A test can also stop because its setup failed. Separate substatuses in the Skipped group show which of these occurred.

### Track small changes over time

The history of a test keeps the substatus of each execution. Thus, you can see a change from **Passed** to **Passed with warning** before the test fails.

## Find tests by status

1. Open **Tests**.
2. Select **Add filter**.
3. Select **Status**.
4. Select one or more substatuses. The list shows the tests that have one of the selected substatuses.

To find all tests in a status group, select all substatuses of that group. The same **Status** filter is available on **Behaviors** and **Packages**.

You can combine the **Status** filter with **Unique params** or **Unique overall**. Total Report first finds the executions with the selected substatuses. Then it keeps the latest of these executions for each test case and parameter set. Thus, the list can show an older failure of a test that passed later. For more information, refer to [Uniqueness](./tests.md#uniqueness).

## Status groups and substatuses

Total Report supplies these substatuses. The UI shows the status groups as **Passed group**, **Failed group**, and **Skipped group**.

| Status group | Substatus               | Meaning                                                                                 |
| ------------ | ----------------------- | --------------------------------------------------------------------------------------- |
| Passed       | **Passed**              | The test passed without problems.                                                       |
| Passed       | **Passed with warning** | The test passed, but there was a warning, an error in the logs, or a failed soft check. |
| Failed       | **Failed**              | The test failed. The substatus does not give the cause.                                 |
| Failed       | **Product bug**         | The test found a defect in the product.                                                 |
| Failed       | **Automation bug**      | The test or the test framework has a defect.                                            |
| Failed       | **System issue**        | The infrastructure, the environment, or an external service caused the failure.         |
| Failed       | **No defect**           | The failure was expected, or it does not show a defect.                                 |
| Failed       | **To investigate**      | Nobody has found the cause of the failure yet.                                          |
| Skipped      | **Skipped**             | The team or the test runner deliberately did not run the test.                          |
| Skipped      | **Aborted**             | The test framework, a timeout, or a failed dependency stopped the test.                 |

The client that publishes the test selects the substatus. Total Report does not select a substatus from the errors or logs of the test.

A test in progress has no status. The **Tests** list shows **No status** for it. The **Launches** list and the launch **Statistics** show **Not set**. You cannot filter by a missing status.

## Review statuses

### In a launch

- On **Launches**, each launch shows a count for each substatus. These counts include before tests, tests, and after tests together. Select a count to open the related records.
- On the details page of a launch, **Statistics** shows separate counts for **Tests**, **Before Tests**, and **After Tests**. Each section shows one count for each status group.

To see the substatuses in **Statistics**:

1. Expand a section, for example **Tests**.
2. Expand a status group.
3. Select the link icon next to a status group or substatus to open the related records.

### On a test

In the **Tests** list, each row shows the name of the substatus. The color mark next to the name has two parts. The left part shows the color of the status group. The right part shows the color of the substatus.

The details page of a test shows the status group and the substatus below the name. An example is **Failed group / Product bug**.

To see how the substatus changed, select **Same params** or **Same overall** next to **History**.

### In behaviors and packages

On **Behaviors** and **Packages**, each branch shows a count for each substatus of the tests in that branch. Move the pointer over a color dot to see the name of the substatus.

### On dashboards

These widgets on **Dashboards** analyze statuses across launches:

- **Unique test status counts** shows counts by status group and substatus for one filter.
- **Status dynamics** shows how the count of each substatus changes across a sequence of filters, for example releases.
- **Status transitions** compares the same tests in two filters. **Changed status** includes changes between substatuses of the same group.

## Publish statuses

CI pipelines and other clients send the substatus with each test through the API. The client must send the substatus together with the finish time.

Send the most precise substatus that the test runner knows. If the cause of a failure is not known, we recommend **To investigate**. After the investigation, a client can replace the substatus through the API. You cannot change a substatus in the UI.

Use the same substatus for the same kind of result in all pipelines. Thus, counts and trends from different pipelines stay comparable.
