# Lexicon

Canonical name, then words to map onto it. "Shipped" means the name is already in this repo — keep it. Sources are the usual names in that system, not a quote to copy into the product.

## Report structure

| User may say | Use | Notes |
| --- | --- | --- |
| run, execution, session, build, job, pipeline, test run | **launch** | ReportPortal, Allure TestOps. Shipped. A CI build may start a launch; it is not the launch. "Session" meaning a logged-in user stays **session** (auth). |
| workspace, team, product, repo (as the container of launches) | **project** | ReportPortal project. Not a table yet; still the name when the container is added. |
| test item, test result, case result, spec, example, scenario | **test** | Shipped entity. Allure says test result, ReportPortal says test item; the name here is test. |
| before, beforeTest, precondition, fixture, beforeEach, beforeAll | **setup** | pytest setup phase, Allure "Set up", xUnit `setUp`. Covers JUnit 6 `@BeforeEach` / `@BeforeAll` and checks before tests. Not its own "fixture" entity. |
| after, afterTest, cleanup, postcondition, afterEach, afterAll | **teardown** | pytest teardown phase, Allure "Tear down", xUnit `tearDown`. Covers JUnit 6 `@AfterEach` / `@AfterAll` and checks after tests. |
| step, action, checkpoint, log step | **step** | Allure step, ReportPortal nested step. Shipped as test step. |
| display name, title (of a test or launch) | **name** | |

## Identity and location

| User may say | Use | Notes |
| --- | --- | --- |
| history id, node id (as identity), unique id, case key, stable test id | **testCaseId** | ReportPortal test case id. Allure `historyId` is the same idea; do not use `historyId` here. Shipped. Parameter values stay out of it. |
| args hash, param hash | **parametersHash** | Shipped. |
| env hash, context hash, matrix hash | **externalParametersHash** | Shipped. Hash of the test's external parameters. |
| argument, arg, input | **parameter** | Each has **name**, **type**, **value**. JUnit 6 `@ParameterizedTest` / `@ParameterizedClass`, pytest params. |
| context param, env param on the test | **external parameter** | Second set of parameters on a test, free to use. Intended for global parameters of a test run shared by several tests. Sent with each test; never derived from the launch. |
| node id, qualified name, full name, method signature (as where the code lives) | **codeRef** plus **language** | Allure package / class / method. Shipped. Not the test case id. Leaf in the packages tree is the test method. |
| feature path, epic, feature, story, component, area, breadcrumb of the product | **behavior** | Allure Behaviors. Shipped. Slash-separated path. |
| package tree, class tree | **packages** | Allure Packages. The page and the tree, not a new entity. |

## Outcomes

| User may say | Use | Notes |
| --- | --- | --- |
| result, verdict, outcome | **status** | |
| bucket, category, rollup, top-level result | **status group** | Fixed: Passed, Failed, Skipped. Shipped. |
| issue type, defect type, resolution, failure reason | **substatus** | Deliberate. ReportPortal issue types apply only to failures; substatus also covers passes. Shipped. |
| product bug, automation bug, system issue, no defect, to investigate | those **substatuses** (`PB`, `AB`, `SI`, `ND`, `TI`) | ReportPortal defect types, same words. |
| green, red, yellow, warning pass, soft pass | Passed / Failed / Skipped, or substatus **Passed with warning** (`PW`) | Do not name a status after a color. |
| broken (Allure) | Failed group, usually substatus **Automation bug** | Allure "broken" is a test defect, not a third group. |
| interrupted, cancelled, aborted, xfail | substatus **Aborted** (`AR`, skipped group) or **No defect** (`ND`) | pytest `xfail` stays a runner word. In the report, a known non-bug failure is No defect. |
| flaky, intermittent | **flaky** | A property of a test case over history, not a status group. |

## Labels, files, measurements

| User may say | Use | Notes |
| --- | --- | --- |
| tag, label, marker, annotation, metadata pair | **attribute** | ReportPortal attribute. Shipped. `key` optional, `value` required. A keyless attribute is the tag-shaped one — do not add a `tags` field. |
| file, screenshot, video, log file, binary, blob | **attachment** | Allure and ReportPortal attachment. Shipped. Bytes live in a **storage**. |
| metric, measurement, benchmark, custom JSON, payload | **artifact** | Shipped: typed JSON, `typeId`, `payload`. Not an attachment. A widget's computed number is a count or a rate, not an artifact. |
| driver, backend (for files) | **storage type** / **storage** | Shipped. |

## Time

| User may say | Use | Notes |
| --- | --- | --- |
| start, start time, started at | **startedTimestamp** | Shipped shape. Not `startedAt`. |
| end, stop, finished at | **finishedTimestamp** | |
| duration, elapsed | **duration** | Usual word (ReportPortal, Allure) if a field is added. Prefer deriving it when start and finish exist. |

## Dashboards

| User may say | Use | Notes |
| --- | --- | --- |
| board, report page, custom view | **dashboard** | ReportPortal, Grafana. Shipped. |
| panel, chart, card, tile (as the entity), visualization, gadget, plugin instance | **widget** | ReportPortal widget. Shipped. Grafana's panel is the same object; the name here is widget. "Tile" is only the rectangle on the page. |
| widget kind, chart type | **widget type** (`typeId`) | Shipped catalog. |
| template variable, dashboard input, global filter on a board | **variable** | Grafana variable. Shipped on the dashboard. Reference in config as `${name}`. |
| options, settings (of one widget) | **config** | Shipped. Unresolved config is what is stored. |
| cached result, snapshot, payload of a widget | **data** | Shipped persisted calculation. |
| refresh, reload, recompute | **recalculate** | Shipped. More precise than Grafana "refresh" because the result is stored. |
| order, rank, z-index | **priority** | Shipped. Lower is higher on the page. |
| width, height in grid units | **layoutW**, **layoutH** | Shipped. |

## Finding and comparing

| User may say | Use | Notes |
| --- | --- | --- |
| search criteria, query (on a list) | **filter** | Existing query params: `attr`, `launchId`, statuses. Text search, if added, is **search**. |
| group by, breakdown, split by | **group by** | Say the dimension: status group, substatus, attribute. |
| trend, timeline, correlation view of one test | **history** | ReportPortal and Allure history. Matching the same `testCaseId` across launches is how history is built. |
| side by side | **compare** | |
| click into a number | **drill-down** | |

## Logs

| User may say | Use | Notes |
| --- | --- | --- |
| event, message record, log line | **log** | OpenTelemetry, Elastic. A file of logs is an **attachment**. Structured numbers or JSON to query are an **artifact**. |
| severity, log level | **level** | `trace`, `debug`, `info`, `warn`, `error`, `fatal` (OpenTelemetry / Elastic). |
| log field, label on a log | **attribute** | This product's word. Elastic says field; do not introduce `field` as a second label type. |
| trace id, span, parent span | **trace**, **span** | OpenTelemetry. Not a test step. |

## UI chrome

Use the control's ordinary name. Domain words stay the labels.

| User may say | Use |
| --- | --- |
| screen, view (a route) | **page** |
| popup, modal | **dialog** |
| dropdown | **select** |
| snackbar, banner (transient) | **toast** |
| status pill, chip for a status | **badge** |
| three dots, kebab | **menu** |
| no-data placeholder | **empty state** |
| column header | **column** |
| nav entry | the domain page: **Launches**, **Behaviors**, **Packages**, **Dashboards** |

## Worked examples

- "Add a `runId` on the test" → `launchId`. Launch is the container.
- "Tag these smoke" → attribute `{ "value": "smoke" }`. No tags collection.
- "Store the screenshot as an artifact" → **attachment**. Artifact is typed JSON.
- "A Grafana panel for pass rate" → a **widget**. Type slug like `pass-rate`, not `panel`.
- "History id so we can correlate" → `testCaseId`. The view is history.
- "Call the warning outcome yellow" → substatus **Passed with warning**.
