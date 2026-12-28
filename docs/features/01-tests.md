# Feature: Tests

Summary

Tests are modeled using three distinct entities to make execution, reporting, and debugging clearer:

1. `before_test` — setup or pre-test checks
2. `test` — the main test
3. `after_test` — teardown or post-test checks

Why the before/after phases matter

- If a `before_test` fails, dependent tests may not run. On some platforms it is impossible to determine exactly which tests were expected to run (for example, certain JUnit 5 parameterized tests), so in case there is no information about before test failed those tests will be silently omitted in the report.
- If an `after_test` fails, cleanup may be incomplete and subsequent tests may fail for unrelated reasons. Reports should highlight this problem.

The test entities have the next characteristics:
1. Name
2. Started timestamp
3. Finished timestamp
4. Status
5. Test case id — the usual name for the same test across launches
6. Parameters hash
7. External parameters hash
8. Launch ID — see [Launches](../developers/launches.md)
9. Parameters
10. External parameters
11. Attributes — custom `key=value` labels (key optional; see [`05-attributes.md`](./05-attributes.md))
12. Behavior — slash-separated ancestry for the Behaviors tree (see [`06-behaviors.md`](./06-behaviors.md))
13. Code ref — language-specific source location for the Packages tree (see [`07-code-ref.md`](./07-code-ref.md))
14. Artifacts — typed JSON measurements attached to the test and searchable on their own (see [`08-artifacts.md`](./08-artifacts.md))
15. Attachments — opaque files (screenshots, archives) stored outside the database (see [`09-attachments.md`](./09-attachments.md))
16. Issues — tracker tickets and whether this test reproduced them. The tests list can be filtered by issue id (see [`11-issues.md`](./11-issues.md))
17. Errors — one or more name-and-message failures on the test or a step (see [`12-errors.md`](./12-errors.md))

Every parameter or external parameter has a name, a type, and a value.

Tests and test steps record their creation time, creator, last update time, and last updater. Changes to a test's attributes also record an update. See [Users](./13-users.md#creation-and-update-metadata).
