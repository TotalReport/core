---
name: write-docs
description: >-
  Writes Total Report user documentation (docs/users/) and developer
  documentation (docs/developers/) in ASD-STE100 Simplified Technical English,
  and migrates old docs/features/ pages.
  Use when the user asks to write, update, or review documentation, document
  the next entity, add a requirement or TODO to the docs, or replace an
  outdated feature doc.
---

# Write docs

Each entity or topic gets two pages with the same file name: `docs/users/<topic>.md` and `docs/developers/<topic>.md`. Use `docs/users/tests.md` and `docs/developers/tests.md` as the reference examples.

## Workflow

1. Document one entity at a time. When asked for the next one, take the first remaining page in `docs/features/`.
2. Read `docs/motivation.md`, the old feature page, and related pages.
3. Verify the behavior in the code: `packages/core-contract/openapi/openapi.yaml`, `packages/core-schema/src/schema.ts`, the routes and DAOs in `apps/core-service/src/`, the UI in `apps/core-ui/src/`, and the tests in `test/tests/`.
4. Write both pages and format them with `pnpm exec prettier --write <files>`.
5. In the same round, finish the migration: remove the old feature page and fix references (see below). Do not wait for a later review to delete the old page.

## Format

- Plain Markdown that can later be published as a static site. No generator-specific syntax.
- YAML frontmatter with `title`, `description`, and `audience` (`users` or `developers`), then one `#` heading.
- Relative links and stable headings. Do not link from the new pages to `docs/features/`.
- Follow the `align-terminology` skill. Write "test runner", never just "runner".
- Rewrite the user's ideas in your own words, using terms common in the industry.
- Keep `docs/motivation.md`. Leave names of other products out of `docs/`.

## Language

Write all docs, both user and developer pages, in ASD-STE100 Simplified Technical English:

- Short sentences, at most 20 words for instructions and 25 for descriptions.
- One instruction per sentence and one topic per paragraph, with at most six sentences in a paragraph.
- Active voice. Use the imperative for instructions.
- No semicolons. Avoid "-ing" verb forms where possible.
- One term for one thing. Do not switch between "client", "publisher", and "test runner" in the same passage.
- Use "must" and "must not" for rules, "can" for possibilities, and "We recommend" for advice.
- Common software terms such as create, update, filter, and delete are fine. Keep UI labels and identifiers unchanged.

## User page

Audience: QA leads, managers, and engineers.

Sections, adapted to the topic:

1. A short definition.
2. `## Business value`, with one `###` per benefit and the main reason first.
3. `## Find ...`, as numbered steps.
4. A separate section for any non-obvious concept, explaining how it works and where its values come from (see `## Uniqueness` in `docs/users/tests.md`).
5. `## Review ...`.
6. `## Publish ...`, if clients send this data.

Guidelines:

- Explain the idea concretely. Avoid vague statements and long worked scenarios. A brief example is enough.
- Define what a concept is before giving examples. Do not present an example as the definition.
- If an entity has several types, explain what each type means and that all of them can be analyzed.
- Use the exact UI labels in bold.
- No API paths, table names, package names, or other internals.

## Developer page

Audience: developers, plugin authors, and AI agents.

Sections in order: intro with links to the user page and related pages, `## Requirements`, `## Data model`, `## API`, `## Storage`, `## Implementation`, `## TODO`.

### Requirements

- Number them `- **PREFIX-1:** ...` in sequence without gaps. Group related requirements together.
- Keep each requirement short and about one rule. Split long requirements into separate points.
- Add a brief reason only when it helps. Make sure the reason does not read as a contradiction of the rule.
- Include only requirements about this page's entity. Put requirements about another entity on that entity's page.
- Describe rules that outlive implementation details. Keep sorting, limits, and endpoint specifics in the later sections.
- Where they apply, cover the same concerns as `docs/developers/tests.md`: client-generated UUIDs, resending requests after a lost connection, UUIDv7, timestamps, atomic writes, attribute isolation, creation and update metadata, deletion, and access. Keep the UUIDv7 rules in `docs/developers/uuidv7.md`. On an entity page, state that the client generates the ID and refer to that page.

### TODO

- Always end with `## TODO`, reusing the intro paragraph from `docs/developers/tests.md`.
- Record planned work from the user or from confirmed gaps. Do not invent items. If there are none, say that no planned work is recorded.
- Each item starts with a bold imperative title and says what the change affects.

## Gaps between intent and code

If the user's description or `docs/motivation.md` disagrees with the code, tell the user what the code does and ask whether to record it in `## TODO`. Do not document unimplemented behavior as current.

## Topic notes

- **Launches:** A release can span several launches, and release analysis belongs to dashboard widgets.
- **Tests:** `parameters` and `externalParameters` are independent of launch fields. External parameters are a free-form second set of parameters, intended for global parameters of a test run. Never say they come from the launch.
- **Widgets:** Widget calculations must not critically affect main processes such as publishing launches and browsing reports. Widgets show stored data until they are recalculated.

## Finish a migration

Do this in the same round as writing the new pages.

1. Search the repository, including hidden files, for the old file name: `rg -n --hidden -g '!.git' "<old-name>" .`
2. Point developer-facing links to `docs/developers/` and user-facing links to `docs/users/`. Also point remaining `docs/features/` pages that mention the topic to the new developer page.
3. Update `docs/README.md`, `AGENTS.md`, and `docs/getting-started.md` where relevant, and add cross-links from related developer pages.
4. Delete the old feature page and search again for leftover references.
5. When the last page in `docs/features/` is gone, remove the remaining mentions of that folder from `docs/README.md`, `AGENTS.md`, and `.cursor/skills/align-terminology/SKILL.md`.
