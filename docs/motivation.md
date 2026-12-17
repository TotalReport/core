# Motivation

Total Report is self-hosted test reporting. The same report is aggregated enough for management to read the health of a release, and detailed enough for a QA lead to see why a single test changed. One installation is one project's report. The data stays on the team's infrastructure.

## The same test across launches

The same test is recognized from launch to launch on its own, by its test case id, apart from the values it was called with. A change of parameters is still that test. Renaming it keeps the history when the test case id stays the same.

That test can also be followed together with its own parameters, so one argument set stays distinct from another. It can be followed again with the external parameters, the values that come from the launch or the environment, so the same call in two environments stays two lines of history.

History is that line. Each launch shows how the test ended, including a pass that later carries a warning, or a warning that later becomes a failure. Compare takes two launches and shows the tests that changed, appeared, or disappeared.

Where the test sits in source is its code ref. Moving the file keeps the same test case id.

## What a launch contains

A launch is one test run. Inside it, setup, the test, and teardown are separate. A failed beforeTest explains tests that never started. A failed afterTest explains later failures that belong to the teardown. Steps inside a test show where it went wrong, so the investigation starts in the report.

## Outcomes

Passed, Failed, and Skipped are the groups a trend can count. A substatus is the finer outcome inside the group, and a team can add its own inside a group.

A pass can be clean, or passed with warning when the test succeeded and the system still showed a problem. A failure can be a product bug, an automation bug, a system issue, something that is not a defect, or still to investigate. A skip can be deliberate, or aborted because the run was stopped.

History and dashboards keep the substatus, so a warning stays visible inside a passing total.

## How a set of tests is chosen

Attributes are labels on a launch, a test, or an artifact: an environment, a suite, an owner, or a bare tag such as nightly. They are how a person, and a dashboard, names the set of tests in scope.

Behaviors group those tests by the product area they cover. The packages tree groups them by where they live in source.

The set can treat a test as one row across its parameters, keep each of its own parameter combinations apart, or keep external parameters apart as well. A release reading usually wants one row per test. An investigation often wants the split.

## Files and extra data

A test can carry attachments: screenshots, logs, archives. The product stores those files with the test.

An artifact is extra structured data on a test, such as a benchmark or a timing the team defines. It is flexible enough that a dashboard can find those artifacts and show them for the tests in scope, across launches.

## Dashboards

A dashboard is a view of a chosen set of tests, built from widgets. One dashboard can be the release report a manager reads: the health of the launches in scope, the warnings, the areas that moved. Another dashboard, with other widgets, can go deep enough for an engineer to investigate what is going on — the same tests, their history, their artifacts, and the failures that need a cause.

The widgets on a dashboard share that scope, so they describe the same set.

A widget keeps the result from the moment it was calculated: a point in time. Opening the dashboard shows that point. When results arrive later in the launch, the widget can be recalculated, and the page then shows the later point.

The team adds widget types in TypeScript for the views they need. A widget reads the report through the product's API and stores its result the same way. The product keeps widgets that are already enough for a written note and for counts of tests by status.

## Publishing the report

A CI run publishes a launch through the API, including from a JUnit report, with test case ids and substatuses. Publishing the same report again leaves what is already stored intact.

People register and sign in. The report is available to an active user whose email is verified.
