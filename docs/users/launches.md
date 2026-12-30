---
title: Launches
description: Investigate failures caused by other tests in the same run and quickly find the relevant tests
audience: users
---

# Launches

A launch groups the tests that were started together by a single command, such as a nightly regression suite or a smoke suite for a release candidate. Every run of a set of tests is expected to be a separate launch, including reruns of the same tests.

## Business value

### Investigate failures caused by other tests

Tests in the same launch can affect one another because they share resources, such as a database, user accounts, or application state. Tests in different launches are expected to be independent, because each launch comes from a separate run.

### Find relevant tests faster

Searching tests directly filters the entire collection of test results, which can grow very large over time. There are far fewer launches than tests, so you can narrow the search in two steps: first filter the launches, then filter the tests within those launches. For example, select the launches with `env=staging` and `nightly`, and then show only the failed tests from those launches.

## Find a launch

1. Open **Launches**. Each row shows the launch name, its start time, and a summary of its test statuses.
2. Enter part of a name in the search field.
3. To narrow the list further, select **Add filter** and choose:
   - **Attributes**, for example `env=staging` and `nightly`. The list then shows launches that have all of the selected attributes. You can also select an attribute displayed on a launch to filter by it.
   - **Saved filter**, to reuse a saved selection of launches.
4. Select a launch name to open its details.

Launch attributes describe the whole run. To find tests across several launches, open **Tests**, **Behaviors**, or **Packages** and add a filter from the **Launch** group, such as the launch or its attributes. For more information, refer to [Attributes](./attributes.md).

## Review a launch

The launch details page shows:

- The launch ID, start time, and finish time. A launch can be published while tests are still running; its finish time appears after the publisher records it.
- When the launch was created and last updated, and by whom.
- The arguments used to start the run and the launch attributes, when provided.
- **Statistics** for the tests in the launch.
- **Issues** reproduced by the tests, grouped by severity. Blockers are highlighted. Select a severity to see the corresponding issues.

To inspect the tests, select a status count or **View tests** in the launches list, or open all tests from the **Statistics** section of the launch details page. From a test, you can read its steps and errors and open its history. When investigating a failure, also check the other tests and the setup and teardown records in the same launch for changes to shared data or the environment.

## Publish launches

CI pipelines and other publishers send launches and their tests to Total Report through the API. Publish all tests started by the same command as one launch. Create a separate launch for every run of a set of tests, including every rerun, even when the tests run in the same environment. Keep the same launch ID only if the publisher retries sending the results of the same run.

Add attributes consistently across pipelines, for example the same `env` and `release` keys, so that launches and tests from different pipelines can be filtered together. For more information, refer to [Attributes](./attributes.md).
