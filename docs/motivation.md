# Motivation

Total Report is self-hosted test reporting. One installation is one project's report, and the data stays on the team's infrastructure.

## Audience-specific dashboards

**Need:** A manager wants the final status with engineers' comments. A QA lead wants detailed counts and rates. An engineer needs to investigate failures in depth. One fixed page cannot serve all three.

**Solution:** The product ships no predefined dashboards. Each dashboard is composed of independent widgets chosen for its audience. Every widget has its own config and filter and computes its own data; widgets on the same dashboard are not forced onto a shared dataset or a dashboard-wide filter, though they can optionally reference the dashboard's variables when the author wants them aligned.

## Reusing a dashboard across releases

**Need:** When a product ships recurring releases, rebuilding the same multi-widget dashboard for every release is repetitive and error-prone.

**Solution:** A dashboard can be duplicated, and every dashboard defines variables—such as a release attribute, an environment, or a launch list—that widgets may reference in their config. When the author wires widgets to those variables, duplicating the dashboard and updating its variable values recalculates every participating widget for the new release at once.

## Recognizing the same test over time

**Need:** A test must stay the same test when it is renamed, moved in source, or called with different arguments, so its history is preserved.

**Solution:** Identity comes from the test case id (`testCaseId`), separate from the test name, parameters, or source location (`codeRef`). A test can also be correlated together with its own parameters and, optionally, its external parameters. External parameters are a second set of parameters on the test, intended for global parameters of a test run that several tests can share, so each parameter set keeps a distinct history and differences in external parameters can be distinguished or ignored as needed.

## Seeing what changed between launches

**Need:** Know how a test ended across launches, including a pass that later carries a warning or becomes a failure, and see what differs between two launches.

**Solution:** History shows a test's status across launches on one line. Compare takes two launches and lists the tests that changed status, appeared, or disappeared.

## Investigating a failure inside a launch

**Need:** Find the cause of a failure without leaving the report, including failures caused by setup or teardown.

**Solution:** A launch separates `beforeTest`, `test`, and `afterTest`. A failed `beforeTest` explains tests that never started, and a failed `afterTest` explains teardown failures. Steps inside a test show where execution went wrong.

## Outcomes more precise than pass or fail

**Need:** Tell a clean pass from a pass with a warning, and distinguish a product bug from an automation bug, a system issue, no defect, or an aborted launch.

**Solution:** Passed, Failed, and Skipped are the status groups counted in high-level rollups. Substatuses capture the finer outcome inside each group—such as Passed with warning, Product bug, Automation bug, System issue, No defect, To investigate, or Aborted—and a team can add custom substatuses inside a group. History and widgets preserve the substatus so warnings remain visible inside passing totals.

## Filtering and grouping tests

**Need:** Filter tests by environment, owner, suite, product area, or source location, and choose between one row per test case and separate rows per parameter set.

**Solution:** Attributes (key-value pairs or keyless attributes such as `nightly` on launches, tests, or artifacts), behaviors (product area hierarchy), and the packages tree (`codeRef` location) select and group tests. Uniqueness modes either collapse a test case into one row or split it by its own parameters and external parameters.

## Opening the tests behind a widget

**Need:** A widget count can represent thousands of tests. Readers need to open exactly those tests, and teams need to reuse a selection of tests, without putting long lists of ids in a URL.

**Solution:** A saved filter stores named criteria for tests, launches, or issues under an id. Criteria are evaluated live; storing ids keeps a fixed set. Plugins create saved filters during calculation as their own users, and a successful recalculation replaces the widget's previous saved filters.

## Attachments

**Need:** Keep binary evidence such as screenshots, logs, and archives with the test, so investigation does not depend on files stored elsewhere.

**Solution:** Attachments store files alongside the test in configured attachment storage.

## Artifacts

**Need:** Record structured measurements defined by the team on a test, such as benchmarks or timings, and read them across launches.

**Solution:** An artifact is a typed JSON payload attached to a test so widgets can query and display those measurements across launches for the tests in scope.

## Dashboards that open instantly on heavy widgets

**Need:** Some widgets scan a large history and take significant time to compute. Recomputing them on every page load would make dashboards slow to open and would cause numbers to shift under the reader while launches continue to arrive.

**Solution:** Each widget stores the data from its last calculation, and opening a dashboard only reads that stored data. Recalculation runs in the background on demand or when the widget's config or a variable it uses changes. While recalculation runs, the widget continues displaying its previous data alongside an in-progress indicator (`pending` or `running`); when it finishes, the new data replaces the old, and a failed run records the error on the widget.

## Widget calculations isolated from the API

**Need:** A heavy or misbehaving widget calculation must not slow down or disrupt publishing launches, browsing the report, or calculating other widgets.

**Solution:** Widgets are calculated in a separate worker service rather than in the API server; the API only enqueues the calculation. Inside the worker, each widget plugin runs in its own worker thread with resource and time limits, so a hung calculation is terminated without affecting the API or other plugins. Database roles restrict the worker and plugins to read-only reporting views and their own plugin data, with no access to authentication or session tables. Each plugin also has its own API user; the worker mints a short-lived token so plugin code can call the HTTP API as that user.

## Custom widget types

**Need:** Teams have reporting questions that default widgets cannot anticipate.

**Solution:** New widget types are packaged in TypeScript as widget plugins with JSON Schemas for their config and persisted data, using the same model as the bundled plugins for Markdown commentary (`text`), test status breakdowns (`unique-test-status-counts`), status dynamics across named filters (`status-dynamics`), and status transitions between two named filters (`status-transitions`).

## Publishing from CI

**Need:** CI pipelines must publish launches—including standard JUnit reports—without duplicating records when a job retries publication.

**Solution:** Launches are published through the API, including from JUnit reports enriched with test case ids and substatuses, and publishing the same report again leaves existing stored data intact.

## Access control and self-hosting

**Need:** Test results and failure details must stay private on the team's own infrastructure and restricted to authorized members.

**Solution:** People register and sign in on the team's self-hosted installation, and access to the report requires an active user with a verified email address. Installed plugins call the API as a plugin user. CI and other automation are meant to use a service account rather than a person's login. Every record created through the API stores the time and user of its creation and last update, and the UI shows these details. User rows stay after a plugin is uninstalled so these records can still resolve who acted.
