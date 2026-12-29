---
title: Tests
description: Analyze before tests, tests, and after tests, and find the records that belong to selected launches
audience: users
---

# Tests

A launch stores three kinds of records. All three can be opened, filtered, counted, and reviewed, and each kind answers a different question:

- **Before Test** — setup that prepares data, users, or the application, such as signing in or creating a customer.
- **Test** — the check of product behavior, such as placing an order or opening a report.
- **After Test** — cleanup that restores data or sessions after the check, such as deleting the customer created for that check.

Each record has its own name, status, start time, finish time, steps, and errors.

## Business value

### Find out whether setup, the check, or cleanup failed

A failure can come from setup, from the check itself, or from cleanup. Recording those as a before test, a test, and an after test lets you open the record that actually failed.

A failed before test can prevent later tests from starting, so the launch shows fewer results than expected. One failed before test can explain the absence of one test or of several tests. On some test runners, the tests that should have followed cannot be listed, and the failed before test is the record that explains the gap. A failed test shows that the product check broke; its steps and errors show where. A failed after test means cleanup did not finish, so leftover data or sessions can cause later tests in the same launch to fail.

Launch **Statistics** count before tests, tests, and after tests separately, so a failed before test or after test stays visible next to the test results.

### Find the relevant tests after selecting launches

Searching tests directly filters every stored test result. There are far fewer launches than tests. Select last night's staging launch first, then open its tests, or open **Tests** and add the **Launch** or **Launch attributes** filter. The same launch filters are available on **Behaviors** and **Packages**.

### Track a test over time

You can track a test in four ways, depending on which executions you want to treat as the same test:

- **Independently.** Each execution is a separate test with its own result.
- **By test case ID.** All executions of the same test case are tracked together, whatever their parameters. This shows how the test case behaves overall.
- **By test case ID and parameters.** Each set of the test's own parameters has its own history. This shows whether a failure is tied to particular input data.
- **By test case ID, parameters, and external parameters.** The history is also split by external parameters, such as the operating system. This shows whether a failure is tied to the global parameters of a test run.

Parameter values stay outside the test case ID, so a test keeps its history when its parameters change. A renamed or moved test also keeps its history when the publisher sends the same test case ID. Before tests and after tests can be tracked in the same ways, so you can follow setup or cleanup that keeps failing.

To see the history, open a test and select its **Test case ID**, **Same params**, or **Same overall**. See [Uniqueness](#uniqueness) for how these values are set.

## Find tests

1. Open **Tests**, or open a launch and select a status count or **View tests**.
2. Enter part of a name in the search field.
3. To narrow the list further, select **Add filter** and choose:
   - **Launch** or **Launch attributes**, to keep only records from the selected runs.
   - **Status**.
   - **Type**: **Before Test**, **Test**, or **After Test**. Use **Before Test** to review failed setup across launches, and **After Test** to review failed cleanup.
   - Test **Attributes**.
   - **Issue**, to keep records that reported a tracker issue.
   - **Saved filter**, to reuse a saved selection.
4. Use the uniqueness control when the list should collapse repeated executions of the same test case. See [Uniqueness](#uniqueness).
5. Select a name to open the details page.

On a launch, **Statistics** lists **Before Tests**, **Tests**, and **After Tests**. Those counts use **Unique overall**. Select a status count in one of those sections to open the matching records of that type.

## Uniqueness

The same test case can run many times, with different parameters and external parameters. Uniqueness decides whether the **Tests** list shows every execution or one row for each distinct test case.

Each record carries three identity values:

- **Test case ID** recognizes the same before test, test, or after test across launches. Parameter values stay outside this ID. If the publisher sends a test case ID, Total Report stores that value. If the publisher omits it, Total Report derives the test case ID from the record name. Send the same test case ID after a rename so the old and new names stay one test case. The code ref is a separate value that shows where the test is in the source code. Thus, a move in the source code does not have to change the test case ID.
- **Parameters hash** identifies the test's own parameters, such as `coupon=SAVE10` on a parameterized checkout test. If the publisher sends a parameters hash, Total Report stores that value. If the publisher omits it, Total Report derives the hash from those parameters. Two executions with the same parameters get the same parameters hash.
- **External parameters hash** identifies the record's external parameters, described below. If the publisher sends an external parameters hash, Total Report stores that value. If the publisher omits it, Total Report derives the hash from those external parameters.

External parameters are a second set of parameters on each record. You can use them however you need, but they are intended for global parameters of a test run that several tests can share. The publisher sends them with each record.

For example, the same test can run on different operating systems. Its executions keep the same test case ID and parameters, while the operating system is stored as an external parameter. You can then distinguish those executions by operating system, or ignore that distinction when you don't need it.

The uniqueness control has three modes. When records are grouped, their type is also taken into account, so a before test, a test, and an after test never collapse into one row.

- **No uniqueness** treats every execution as a separate test. Records are not grouped by test case ID, so each matching execution appears in its own row.
- **Unique params** keeps one row per type, test case ID, and parameters hash, and ignores external parameters. Checkout with `coupon=SAVE10` and checkout with `coupon=SAVE20` stay as two rows. Ten executions of checkout with `coupon=SAVE10` become one row, even if they ran on different operating systems.
- **Unique overall** also includes the external parameters hash. The same checkout with `coupon=SAVE10` on two operating systems stays as two rows when the operating system is stored as an external parameter.

When uniqueness collapses several records, the list keeps the latest finished execution. Unfinished records rank after finished ones. Open that row to review the kept execution, or open **History** from the details page to see the other executions of the same test case.

## Review a test

The details page is the same for a before test, a test, and an after test. It shows:

- The name, status, and type.
- **History** links. **Same params** lists executions with the same test case ID and parameters, and **Same overall** also matches the external parameters.
- The ID, the launch, start time, and finish time. A record can be published while it is still running; its finish time and status appear after the publisher records them.
- When the record was created and last updated, and by whom.
- The test case ID, parameters hash, and external parameters hash. Select the test case ID to list every result of that test case.
- Behaviors, code ref, parameters, external parameters, and attributes, when provided.
- **Steps**, in start-time order. Expand a step to see its thread, process, times, and any errors recorded on that step.
- Artifacts and attachments.
- **Issues** reported by the record, and record-level **Errors**.

When a test fails, open the before tests and after tests from the same launch. A failed before test explains the absence of one test or of several tests that never started. A failed after test explains leftover data that can affect later checks.

## Publish tests

CI pipelines and other publishers send these records through the API. Publish every before test, test, and after test started by the same command into the same launch, each as its own record. Give each record its own ID, and keep that ID only when retrying publication of the same execution.

Send setup as a before test and cleanup as an after test. A failed setup or cleanup then appears in launch statistics even when the checks themselves never ran or later failed for another reason.

Send the test case ID when the record is renamed, moved, or called with different arguments and history should continue. Keep parameter values out of the test case ID. Record the record's own parameters separately from its external parameters, which are intended for global parameters of a test run.

Publish a record when it starts. Set its finish time and status when it finishes. Record steps as they run, and attach errors, artifacts, attachments, and issues to the record they belong to.
