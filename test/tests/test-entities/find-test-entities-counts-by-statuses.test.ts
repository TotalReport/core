import { CoreEntititesGenerator } from "@total-report/core-entities-generator/core-entities";
import {
  DEFAULT_TEST_STATUSES
} from "@total-report/core-schema/constants";
import {
  after,
  earlier,
} from "@total-report/core-entities-generator/utils";
import type { FindTestEntitiesCountsByStatusesResponse } from "@total-report/core-contract/client";
import { expect } from "earl";
import { describe, test } from "mocha";
import { loginVerifiedTestUser } from "../../tools/auth.js";
import type { VerifiedTestUserSession } from "../../tools/auth.js";
import "../../tools/earl-extensions.js";
import { expect_toBe } from "../../tools/utils.js";

let client: VerifiedTestUserSession["client"];
let generator: CoreEntititesGenerator;

before(async () => {
  ({ client, generator } = await loginVerifiedTestUser());
});

describe("find test entities counts by statuses", () => {
  beforeEach(async () => {
    await generator.launches.deleteAll();
  });

  test("distincts by test correlation ID", async () => {
    // Create a launch
    const launch = await generator.launches.create({});

    // create tests with different correlation IDs
    const passedStatusId = DEFAULT_TEST_STATUSES.PASSED.id;
    const testArgumentsHash = "89fbeb32-2f4b-43a8-b942-7712fc695c4e";

    await generator.tests.createMultipleTests(2, () => {
      return {
        launchId: launch.id,
        statusId: passedStatusId,
        testCaseId: "25d50f30-9fe2-4d6e-a770-bf40835f0f71",
        parametersHash: testArgumentsHash,
      };
    });

    await generator.tests.createMultipleTests(3, () => {
      return {
        launchId: launch.id,
        statusId: passedStatusId,
        testCaseId: "1d57a097-4019-480e-a8b0-0f0cbb1a6f85",
        parametersHash: testArgumentsHash,
      };
    });

    // With distinct=true, expect 2 distinct test entities
    const responseWithDistinct = await client.findTestEntitiesCountsByStatuses({
      query: { distinct: true },
    });
    expect(responseWithDistinct).toEqual({
      headers: expect.anything(),
      status: 200,
      body: [
        {
          entityType: "test",
          statusGroupId: DEFAULT_TEST_STATUSES.PASSED.groupId,
          statusId: passedStatusId,
          count: 2,
        },
      ],
    });

    // With distinct=false, expect all 5 test entities to be counted
    const responseWithoutDistinct =
      await client.findTestEntitiesCountsByStatuses({
        query: { distinct: false },
      });

    expect(responseWithoutDistinct).toEqual({
      headers: expect.anything(),
      status: 200,
      body: [
        {
          entityType: "test",
          statusGroupId: DEFAULT_TEST_STATUSES.PASSED.groupId,
          statusId: passedStatusId,
          count: 5,
        },
      ],
    });
  });

  test("handles null status IDs", async () => {
    // Create a launch
    const launch = await generator.launches.create({});

    const testCorrelationId = "ebd297c7-878d-4104-b232-d69129005e81";
    const testArgumentsHash = "f21e0195-1a62-45b7-a8c3-dc1475cec94e";

    // Create tests with null status ID
    await generator.tests.createMultipleTests(2, () => {
      return {
        launchId: launch.id,
        statusId: undefined,
        testCaseId: testCorrelationId,
        parametersHash: testArgumentsHash,
      };
    });

    // Create a test with non-null status ID
    await generator.tests.createMultipleTests(3, () => {
      return {
        launchId: launch.id,
        statusId: DEFAULT_TEST_STATUSES.PASSED.id,
        testCaseId: "a5ac058d-60cf-4a50-a809-a20360617a3f",
        parametersHash: "5bfdd3a6-9bd4-4603-8764-08fae78e4a6e",
      };
    });

    // With distinct=true, expect 2 distinct test entities
    const response = await client.findTestEntitiesCountsByStatuses({
      query: { distinct: true },
    });

    expect_toBe(response.status, 200);

    response.body = sortCounts(response.body);

    expect(response).toEqual({
      headers: expect.anything(),
      status: 200,
      body: [
        {
          entityType: "test",
          statusGroupId: null,
          statusId: null,
          count: 1,
        },
        {
          entityType: "test",
          statusGroupId: DEFAULT_TEST_STATUSES.PASSED.groupId,
          statusId: DEFAULT_TEST_STATUSES.PASSED.id,
          count: 1,
        },
      ],
    });

    // With distinct=false, expect all 5 test entities to be counted
    const responseDistinctFalse = await client.findTestEntitiesCountsByStatuses(
      {
        query: { distinct: false },
      },
    );

    expect_toBe(responseDistinctFalse.status, 200);

    responseDistinctFalse.body = sortCounts(responseDistinctFalse.body);

    expect(responseDistinctFalse).toEqual({
      headers: expect.anything(),
      status: 200,
      body: [
        {
          entityType: "test",
          statusGroupId: null,
          statusId: null,
          count: 2,
        },
        {
          entityType: "test",
          statusGroupId: DEFAULT_TEST_STATUSES.PASSED.groupId,
          statusId: DEFAULT_TEST_STATUSES.PASSED.id,
          count: 3,
        },
      ],
    });
  });

  test("takes status of the latest created test", async () => {
    // Create a launch
    const launch = await generator.launches.create({});

    // Create tests with different statuses and started timestamps
    const testCorrelationId = "9b064b46-49ee-46c1-b814-70276a16d7cc";
    const testArgumentsHash = "af8d4b15-56b1-455f-8f3c-c8bd15f9c7fe";
    const passedStatusId = DEFAULT_TEST_STATUSES.PASSED.id;
    const timestampBefore = new Date("2023-01-01T00:00:01Z");
    const timestampAfter = after({
      timestamp: timestampBefore,
      delayMilliseconds: 3000,
    });

    await generator.tests.createTest({
      launchId: launch.id,
      testCaseId: testCorrelationId,
      parametersHash: testArgumentsHash,
      startedTimestamp: timestampBefore,
      finishedTimestamp: after({
        timestamp: timestampBefore,
        delayMilliseconds: 1000,
      }),
      statusId: passedStatusId,
    });

    await generator.tests.createTest({
      launchId: launch.id,
      testCaseId: testCorrelationId,
      parametersHash: testArgumentsHash,
      statusId: undefined,
    });

    // With distinct=true, expect 1 distinct test entity
    const responseWithDistinct = await client.findTestEntitiesCountsByStatuses({
      query: { distinct: true },
    });

    expect(responseWithDistinct).toEqual({
      headers: expect.anything(),
      status: 200,
      body: [
        {
          entityType: "test",
          statusGroupId: null,
          statusId: null,
          count: 1,
        },
      ],
    });

    // With distinct=false, expect all 2 test entities to be counted
    const responseWithoutDistinct =
      await client.findTestEntitiesCountsByStatuses({
        query: { distinct: false },
      });

    expect_toBe(responseWithoutDistinct.status, 200);

    responseWithoutDistinct.body = sortCounts(responseWithoutDistinct.body);

    expect(responseWithoutDistinct).toEqual({
      headers: expect.anything(),
      status: 200,
      body: [
        {
          entityType: "test",
          statusGroupId: null,
          statusId: null,
          count: 1,
        },
        {
          entityType: "test",
          statusGroupId: DEFAULT_TEST_STATUSES.PASSED.groupId,
          statusId: passedStatusId,
          count: 1,
        },
      ],
    });
  });

  test("takes status of the latest finished test if other dates are equal", async () => {
    // Create a launch
    const launch = await generator.launches.create({});

    // Create tests with different statuses and finished timestamps
    const testCorrelationId = "4c1fab0f-b7a3-4fb4-a2e3-dd71fd2c1018";
    const testArgumentsHash = "05af10c3-64a6-4df9-a28f-8df164b767c0";
    const passedStatusId = DEFAULT_TEST_STATUSES.PASSED.id;
    const failedStatusId = DEFAULT_TEST_STATUSES.FAILED.id;
    const timestampBefore = new Date("2023-01-01T00:00:01Z");
    const timestampAfter = after({
      timestamp: timestampBefore,
      delayMilliseconds: 3000,
    });

    await generator.tests.createTest({
      launchId: launch.id,
      testCaseId: testCorrelationId,
      parametersHash: testArgumentsHash,
      startedTimestamp: timestampBefore,
      finishedTimestamp: earlier({
        timestamp: timestampAfter,
        delayMilliseconds: 1000,
      }),
      statusId: passedStatusId,
    });

    await generator.tests.createTest({
      launchId: launch.id,
      testCaseId: testCorrelationId,
      parametersHash: testArgumentsHash,
      startedTimestamp: timestampBefore,
      finishedTimestamp: timestampAfter,
      statusId: failedStatusId,
    });

    // With distinct=true, expect 1 distinct test entity
    const responseWithDistinct = await client.findTestEntitiesCountsByStatuses({
      query: { distinct: true },
    });

    expect(responseWithDistinct).toEqual({
      headers: expect.anything(),
      status: 200,
      body: [
        {
          entityType: "test",
          statusGroupId: DEFAULT_TEST_STATUSES.FAILED.groupId,
          statusId: failedStatusId,
          count: 1,
        },
      ],
    });

    // With distinct=false, expect all 2 test entities to be counted
    const responseWithoutDistinct =
      await client.findTestEntitiesCountsByStatuses({
        query: { distinct: false },
      });

    expect_toBe(responseWithoutDistinct.status, 200);

    responseWithoutDistinct.body = sortCounts(responseWithoutDistinct.body);

    expect(responseWithoutDistinct).toEqual({
      headers: expect.anything(),
      status: 200,
      body: [
        {
          entityType: "test",
          statusGroupId: DEFAULT_TEST_STATUSES.FAILED.groupId,
          statusId: failedStatusId,
          count: 1,
        },
        {
          entityType: "test",
          statusGroupId: DEFAULT_TEST_STATUSES.PASSED.groupId,
          statusId: passedStatusId,
          count: 1,
        },
      ],
    });
  });

  test("filters by launchId", async () => {
    // Create two launches
    const launch1 = await generator.launches.create({});

    const launch2 = await generator.launches.create({});

    // Create tests with same status across launches
    const passedStatusId = DEFAULT_TEST_STATUSES.PASSED.id;

    // Two tests for launch1
    await generator.tests.createMultipleTests(2, () => {
      return {
        launchId: launch1.id,
        statusId: passedStatusId,
        testCaseId: "d7fe4a92-1c56-4b38-8a7e-9fd3c5e2a64b",
        parametersHash: "e91a38b5-4728-4f67-bcd2-3c7250d8e7f6",
      };
    });

    // Three tests for launch2
    await generator.tests.createMultipleTests(3, () => {
      return {
        launchId: launch2.id,
        statusId: passedStatusId,
        testCaseId: "84a6c95d-3e71-4b0f-9c2a-1d85fe7b3c6e",
        parametersHash: "2a9e31f8-7db6-4c05-b817-5e394fd87a2c",
      };
    });

    // Filter by launch1 ID
    const responseLaunch1 = await client.findTestEntitiesCountsByStatuses({
      query: { launchId: launch1.id, distinct: false },
    });

    expect_toBe(responseLaunch1.status, 200);

    expect(responseLaunch1).toEqual({
      headers: expect.anything(),
      status: 200,
      body: [
        {
          entityType: "test",
          statusGroupId: DEFAULT_TEST_STATUSES.PASSED.groupId,
          statusId: passedStatusId,
          count: 2,
        },
      ],
    });

    // Without filter - should return all 5 tests
    const responseAll = await client.findTestEntitiesCountsByStatuses({
      query: { distinct: false },
    });

    expect_toBe(responseAll.status, 200);

    expect(responseAll).toEqual({
      headers: expect.anything(),
      status: 200,
      body: [
        {
          entityType: "test",
          statusGroupId: DEFAULT_TEST_STATUSES.PASSED.groupId,
          statusId: passedStatusId,
          count: 5, // 2 + 3
        },
      ],
    });
  });

  test("handles multiple entity types within the same launch", async () => {
    const launch = await generator.launches.create({});

    const passedStatusId = DEFAULT_TEST_STATUSES.PASSED.id;

    // Create one entity of each type with the passed status
    await generator.tests.createSetup({
      launchId: launch.id,
      statusId: passedStatusId,
    });

    await generator.tests.createTest({
      launchId: launch.id,
      statusId: passedStatusId,
    });

    await generator.tests.createTeardown({
      launchId: launch.id,
      statusId: passedStatusId,
    });

    const response = await client.findTestEntitiesCountsByStatuses({
      query: { distinct: true },
    });

    expect_toBe(response.status, 200);

    // Sort the response for easier comparison
    response.body = sortCounts(response.body);

    expect(response).toEqual({
      headers: expect.anything(),
      status: 200,
      body: [
        {
          entityType: "setup",
          statusGroupId: DEFAULT_TEST_STATUSES.PASSED.groupId,
          statusId: passedStatusId,
          count: 1,
        },
        {
          entityType: "teardown",
          statusGroupId: DEFAULT_TEST_STATUSES.PASSED.groupId,
          statusId: passedStatusId,
          count: 1,
        },
        {
          entityType: "test",
          statusGroupId: DEFAULT_TEST_STATUSES.PASSED.groupId,
          statusId: passedStatusId,
          count: 1,
        },
      ],
    });
  });

  test("uniqueness=params ignores external parameters; overall does not", async () => {
    const launch = await generator.launches.create({});
    const passedStatusId = DEFAULT_TEST_STATUSES.PASSED.id;
    const chrome = "3b1f2c4d-5e6f-4a7b-8c9d-0e1f2a3b4c5d";
    const firefox = "9a8b7c6d-5e4f-4321-b0a9-8f7e6d5c4b3a";
    for (const externalParametersHash of [chrome, firefox, firefox]) {
      await generator.tests.createTest({
        launchId: launch.id,
        statusId: passedStatusId,
        testCaseId: "0f9b8a52-7c3e-4b1d-9a6f-2e5d8c7b4a31",
        parametersHash: "6d2e1f0a-8b9c-4d7e-a5f3-1c2b3a4d5e6f",
        externalParametersHash,
      });
    }
    await generator.tests.createTest({
      launchId: launch.id,
      statusId: passedStatusId,
      testCaseId: "0f9b8a52-7c3e-4b1d-9a6f-2e5d8c7b4a31",
      parametersHash: "1a2b3c4d-5e6f-4789-a0b1-c2d3e4f50617",
      externalParametersHash: chrome,
    });

    const total = async (
      uniqueness: "none" | "testCaseId" | "params" | "overall",
    ) => {
      const response = await client.findTestEntitiesCountsByStatuses({
        query: { uniqueness },
      });
      expect_toBe(response.status, 200);
      return (response.body as StatusesCountsResponse).reduce(
        (sum, row) => sum + row.count,
        0,
      );
    };

    expect(await total("none")).toEqual(4);
    expect(await total("testCaseId")).toEqual(1);
    expect(await total("params")).toEqual(2);
    expect(await total("overall")).toEqual(3);
  });

  test("filters by entityTypes and attributes", async () => {
    const launch = await generator.launches.create({});
    const passedStatusId = DEFAULT_TEST_STATUSES.PASSED.id;
    await generator.tests.createSetup({
      launchId: launch.id,
      statusId: passedStatusId,
    });
    await generator.tests.createTest({
      launchId: launch.id,
      statusId: passedStatusId,
      attributes: [{ key: "suite", value: "smoke" }],
    });
    await generator.tests.createTest({
      launchId: launch.id,
      statusId: passedStatusId,
      attributes: [{ key: "suite", value: "regression" }],
    });

    const byType = await client.findTestEntitiesCountsByStatuses({
      query: { entityTypes: ["setup"], uniqueness: "none" },
    });
    expect_toBe(byType.status, 200);
    expect(
      (byType.body as StatusesCountsResponse).map((row) => [
        row.entityType,
        row.count,
      ]),
    ).toEqual([["setup", 1]]);

    const byAttribute = await client.findTestEntitiesCountsByStatuses({
      query: { entityTypes: ["test"], attr: ["suite=smoke"], uniqueness: "none" },
    });
    expect_toBe(byAttribute.status, 200);
    expect(
      (byAttribute.body as StatusesCountsResponse).map((row) => [
        row.entityType,
        row.count,
      ]),
    ).toEqual([["test", 1]]);
  });
});

type StatusesCountsResponse = FindTestEntitiesCountsByStatusesResponse;

function sortCounts(arr: StatusesCountsResponse) {
  return arr.sort((a, b) => {
    if (a.entityType < b.entityType) return -1;
    if (a.entityType > b.entityType) return 1;
    if (a.statusId == null && b.statusId != null) return -1;
    if (a.statusId != null && b.statusId == null) return 1;
    if (a.statusId != null && b.statusId != null && a.statusId < b.statusId)
      return -1;
    if (a.statusId != null && b.statusId != null && a.statusId > b.statusId)
      return 1;
    return 0;
  });
}
