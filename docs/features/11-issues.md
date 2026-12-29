# Feature: Issues

An issue is a tracker ticket (for example a Jira key) that a test can report. The issue id is the tracker key. Reproduction stays in the test; Total Report stores the verdict the runner or a person recorded.

## Issue

| Field | Role |
|-------|------|
| `id` | Tracker key, 1–256 characters. Primary key for the instance. |
| `name` | Display name. |
| `url` | Link to the tracker. |
| `description` | Optional Markdown, max 32 KiB. Omitted on the catalog list. |
| `severity` | `blocker`, `critical`, `normal`, `minor`, `trivial`, or unset. |
| `closedTimestamp` | When the ticket was closed. Null means open. |
| `updatedTimestamp` | Freshness of the snapshot above. |
| `createdByUserId` | User who first reported the issue. |
| `updatedByUserId` | User who last changed the issue snapshot. |
| `createdTimestamp` | When the issue was first stored. Later reports do not move it. Rows that already existed use the earliest linked test start. |

On the issue page, the field grid shows severity, status, created, creator, updated, and updated by. **Closed** appears when `closedTimestamp` is set. **Edit** opens a draft of name, url, description, severity, and open or closed. **Save** stores that draft. **Cancel** drops it. A later report can still overwrite the snapshot. **Tests** opens the tests list filtered by this issue id. The stored verdict stays on each test; the issue page does not list those verdicts.

A report sends the full snapshot. Title, url, description, severity, and `closedTimestamp` replace the stored snapshot only when the request `updatedTimestamp` is strictly later. `createdTimestamp` is set on the first report and stays. The test's status is always saved. A manual patch of name, url, description, `closedTimestamp`, or severity sets `updatedTimestamp` to the server time. Omitted fields stay. Null or an empty description clears it. A later report can overwrite that patch.

Deleting the last test that references an issue deletes the issue.

## Status on a test

One row per test and issue:

- `reproduced`
- `notReproduced`
- `unknown` — the runner attached the issue and the reproduction verdict is missing

`unknown` is not the test [substatus](../developers/statuses.md) To investigate. On the test page, **Decide** reveals `reproduced`, `notReproduced`, and `unknown`. A later runner post overwrites that status.

A reproduction counts as closed-but-reproduced only when `closedTimestamp` is set and the test `startedTimestamp` is at or after that time. `unknown` and `notReproduced` do not count. On a test, that comparison highlights the report so a later close does not mark earlier tests. The issues catalog does not show verdict counts or that highlight. A stored verdict does not change when the ticket is later closed.

Each test-issue link records its own creation time, creator, last update time, and last updater. A report or patch that changes the link's status records the caller and server time on that link. An identical report leaves the link unchanged. A stale report leaves the issue itself unchanged.

## Launch counts

A launch counts a ticket once, and only when a test in that launch reported `reproduced`. `reproducedWhileClosedCount` counts distinct tickets that have at least one such test started at or after `closedTimestamp`.

The launch page calls out a non-zero blocker count and links to the filtered catalog.
