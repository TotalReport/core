---
name: align-terminology
description: >-
  Do not adopt names the user coins. Whenever the user names a concept, field,
  status, page, widget, filter, column, button, message, or other UI, API, or
  schema term, use the word already established by mature test reporting
  (ReportPortal, Allure), test runners (JUnit, pytest, Playwright), analytics
  dashboards (Grafana, ReportPortal widgets), and logging (OpenTelemetry,
  Elastic). Use on every naming decision in Total Report, including replies,
  docs, OpenAPI, database columns, and UI copy.
---

# Align terminology

The user's word is a description of the idea. It is not the name. Write the established term into the product, the docs, and the rest of the reply.

## Choose the name

1. If `docs/users/`, `docs/developers/`, `docs/features/`, `docs/motivation.md`, `packages/core-contract/openapi/openapi.yaml`, or `packages/core-schema/src/schema.ts` already names this concept, use that name. Do not add a synonym or alias field.
2. Otherwise use the canonical term in [lexicon.md](lexicon.md).
3. If the lexicon has no row, take the term used by the systems that own that kind of object (below). Require the primary system's word, confirmed by one other system, or one term that clearly dominates. For a report object, prefer the word a QA lead coming from ReportPortal already knows.
4. If no established term exists, use a short concrete noun in the same shape as neighboring fields (`startedTimestamp`, not `timeWhenItBegan`). Say once that the term is new.

Do this before writing identifiers, labels, headings, or enums. Do not rename a shipped field just because a synonym also exists in the industry.

## Which system owns the object

| Kind of object | Primary, then confirming |
| --- | --- |
| Report container, test, status, history, attribute, attachment, dashboard widget | ReportPortal, then Allure |
| How a runner names code, parameters, phases, retries | JUnit 6, pytest, or Playwright — then the report-tool word if reports already absorbed it |
| Dashboard variable, time range, threshold, refresh | Grafana. The tile entity stays **widget** (ReportPortal), not Grafana **panel** |
| Log, level, trace, span | OpenTelemetry, then Elastic |

Map runner mechanics into the report model: fixture hooks (`beforeEach` / `afterEach`) → `setup` / `teardown`; source location → `codeRef`; stable identity across launches → `testCaseId` (not the node id).

## Say it once

When the chosen word differs from the user's, one sentence, then only the chosen word:

`Using **launch** for this (ReportPortal; you called it a run).`

Do not keep both names alive in identifiers, headings, or UI (`run (launch)`, `runId`).

## Shape

- API and TypeScript: camelCase, matching neighbors (`testCaseId`, `startedTimestamp`, `statusId`).
- Database: snake_case of the same words.
- UI label: the same words as the field. Match sentence case or title case already on that page.
- Type ids and widget type ids: short kebab-case slugs (`filesystem`, `unique-test-status-counts`).
- Timestamps end in `Timestamp`. Foreign keys end in `Id`. Client-generated ids are UUIDv7 where siblings are.
- Status records use the existing two-letter ids (`PS`, `PW`, `FL`, …). New substatuses follow that pattern and sit inside Passed, Failed, or Skipped.

## Override

The first mention is not an instruction to keep that word. Only after you state the mapping, and the user explicitly requires their exact name, use it. Note the deviation beside the field in the feature doc.

## Do not

- Coin a term, or copy a metaphor (bucket, envelope, blob, card-as-entity) when a standard noun exists.
- Call the auth `sessions` table a test run. A test run is a **launch**.
- Split one concept into two names "for clarity" (no `tags` field beside `attributes`, no `panel` beside `widget`).
