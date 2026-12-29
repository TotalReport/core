# Feature: Test case identity

To understand how test statuses change over time (for example, between releases), the same test case has to be recognized across launches. See [Launches](../developers/launches.md) and [Tests](../developers/tests.md).

`testCaseId` is the usual name for that id. Common practice keeps parameter values out of it. The parts stay separate:

1. `testCaseId` — the id compared when finding the same test in other launches. Parameter-independent, so a parameter change does not look like a new test.
2. `parametersHash` — hash of the test's own parameters (JUnit parameterized tests, pytest params).
3. `externalParametersHash` — hash of a second set of parameters stored on the test. Users can use it as they wish; it is intended for global parameters of a test run that several tests can share. Keeping it separate lets users distinguish or combine executions that differ only in these parameters.

If these fields are not set explicitly, the defaults are:
- `testCaseId`: the MD5 hash of the test name
- `parametersHash`: the MD5 hash of the JSON representation of the parameters
- `externalParametersHash`: the MD5 hash of the JSON representation of the external parameters

Set `testCaseId` explicitly when a test is renamed and history should continue. `codeRef` is the source location, not this id. Moving a test in source does not have to change the test case id.
