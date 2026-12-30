import { CoreEntititesGenerator } from "@total-report/core-entities-generator/core-entities";
import { describe, test } from "mocha";
import { loginVerifiedTestUser } from "../../tools/auth.js";
import type { VerifiedTestUserSession } from "../../tools/auth.js";
import type {
  CreateTestResponse,
  FindTestsResponse,
} from "@total-report/core-contract/client";
import { expect } from "earl";
import { DEFAULT_TEST_STATUSES } from "@total-report/core-schema/constants";
import "../../tools/earl-extensions.js";

let client: VerifiedTestUserSession["client"];
let generator: CoreEntititesGenerator;

before(async () => {
  ({ client, generator } = await loginVerifiedTestUser());
});

describe("test entities", () => {
  beforeEach(async () => {
    await generator.launches.deleteAll();
  });

  test("include all types of entities", async () => {
    const launch1 = await generator.launches.create();
    const launch2 = await generator.launches.create();

    const setup1Launch1 = await generator.tests.createSetup({
      launchId: launch1.id,
    });
    const setup1Launch2 = await generator.tests.createSetup({
      launchId: launch2.id,
    });

    const setup2Launch1 = await generator.tests.createSetup({
      launchId: launch1.id,
    });
    const setup2Launch2 = await generator.tests.createSetup({
      launchId: launch2.id,
    });

    const setup3Launch1 = await generator.tests.createSetup({
      launchId: launch1.id,
    });
    const setup3Launch2 = await generator.tests.createSetup({
      launchId: launch2.id,
    });

    const test1Launch1 = await generator.tests.createTest({
      launchId: launch1.id,
    });
    const test1Launch2 = await generator.tests.createTest({
      launchId: launch2.id,
    });

    const test2Launch1 = await generator.tests.createTest({
      launchId: launch1.id,
    });
    const test2Launch2 = await generator.tests.createTest({
      launchId: launch2.id,
    });

    const test3Launch1 = await generator.tests.createTest({
      launchId: launch1.id,
    });
    const test3Launch2 = await generator.tests.createTest({
      launchId: launch2.id,
    });

    const teardown1Launch1 = await generator.tests.createTeardown({
      launchId: launch1.id,
    });
    const teardown1Launch2 = await generator.tests.createTeardown({
      launchId: launch2.id,
    });

    const teardown2Launch1 = await generator.tests.createTeardown({
      launchId: launch1.id,
    });
    const teardown2Launch2 = await generator.tests.createTeardown({
      launchId: launch2.id,
    });

    const teardown3Launch1 = await generator.tests.createTeardown({
      launchId: launch1.id,
    });
    const teardown3Launch2 = await generator.tests.createTeardown({
      launchId: launch2.id,
    });

    const entitiesByLaunch = await client.findTests({
      query: {
        launchId: launch1.id,
        limit: 20,
        offset: 0,
      },
    });

    expect(entitiesByLaunch).toEqual({
      headers: expect.anything(),
      status: 200,
      body: {
        items: [
          teardownToEntity(teardown3Launch1),
          teardownToEntity(teardown2Launch1),
          teardownToEntity(teardown1Launch1),
          testToEntity(test3Launch1),
          testToEntity(test2Launch1),
          testToEntity(test1Launch1),
          setupToEntity(setup3Launch1),
          setupToEntity(setup2Launch1),
          setupToEntity(setup1Launch1),
        ],
        pagination: {
          limit: 20,
          offset: 0,
          total: 9,
        },
      },
    });
  });

  test("by launchId", async () => {
    const launch = await generator.launches.create({});
    const created = await generator.tests.createTest({ launchId: launch.id });

    // Record that should be filtered out
    const launch2 = await generator.launches.create({});
    await generator.tests.createTest({ launchId: launch2.id });

    const limit = 10;
    const offset = 0;

    const response = await client.findTests({
      query: { launchId: launch.id, limit, offset },
    });

    expect(response).toEqual({
      headers: expect.anything(),
      status: 200,
      body: {
        pagination: {
          total: 1,
          limit,
          offset,
        },
        items: [testToEntity(created)],
      },
    });
  });

  test("by testCaseId", async () => {
    const launch = await generator.launches.create();
    const testCaseId = "cf11c6c2-ed80-46d6-ac55-d1181b59a69f";
    const created = await generator.tests.createTest({
      launchId: launch.id,
      testCaseId,
    });

    // Record that should be filtered out
    await generator.tests.createTest({
      launchId: launch.id,
      testCaseId: "0f4ae45f-69c4-4afc-9367-610dd423aa6c",
    });

    const limit = 10;
    const offset = 0;

    const response = await client.findTests({
      query: { testCaseId, limit, offset },
    });

    expect(response).toEqual({
      headers: expect.anything(),
      status: 200,
      body: {
        pagination: {
          total: 1,
          limit,
          offset,
        },
        items: [testToEntity(created)],
      },
    });
  });

  test("by parametersHash", async () => {
    const launch = await generator.launches.create();
    const parametersHash = "cf555a84-75b5-4d08-b5ce-639ec35015fd";
    const created = await generator.tests.createTest({
      launchId: launch.id,
      parametersHash,
    });

    // Record that should be filtered out
    await generator.tests.createTest({
      launchId: launch.id,
      parametersHash: "7daae764-6eca-44d8-9324-020a8fb4507a",
    });

    const limit = 10;
    const offset = 0;

    const response = await client.findTests({
      query: { parametersHash, limit, offset },
    });

    expect(response).toEqual({
      headers: expect.anything(),
      status: 200,
      body: {
        pagination: {
          total: 1,
          limit,
          offset,
        },
        items: [testToEntity(created)],
      },
    });
  });

  test("by externalParametersHash", async () => {
    const launch = await generator.launches.create();
    const externalParametersHash = "409cb2f4-2785-4a22-a55a-38d00cf3c619";
    const created = await generator.tests.createTest({
      launchId: launch.id,
      externalParametersHash,
    });

    // Record that should be filtered out
    await generator.tests.createTest({
      launchId: launch.id,
      externalParametersHash: "44fc3efe-0d5d-448c-9778-e76ccc9446e7",
    });

    const limit = 10;
    const offset = 0;

    const response = await client.findTests({
      query: { externalParametersHash, limit, offset },
    });

    expect(response).toEqual({
      headers: expect.anything(),
      status: 200,
      body: {
        pagination: {
          total: 1,
          limit,
          offset,
        },
        items: [testToEntity(created)],
      },
    });
  });

  test("distinct entities", async () => {
    const launch = await generator.launches.create();
    const testCaseId = "123e4567-e89b-12d3-a456-426614174000";
    const parametersHash = "6a6cd8dd-3dd7-4804-b98b-ce70cfb93496";
    const created1 = await generator.tests.createTest({
      launchId: launch.id,
      testCaseId,
      parametersHash,
    });
    const created2 = await generator.tests.createTest({
      launchId: launch.id,
      testCaseId,
      parametersHash,
    });

    const limit = 10;
    const offset = 0;

    const response = await client.findTests({
      query: {
        testCaseId,
        parametersHash,
        uniqueness: "overall",
        limit,
        offset,
      },
    });

    expect(response).toEqual({
      headers: expect.anything(),
      status: 200,
      body: {
        pagination: {
          total: 1,
          limit,
          offset,
        },
        items: [testToEntity(created2)],
      },
    });
  });

  test("uniqueness=testCaseId ignores parameters and external parameters", async () => {
    const launch = await generator.launches.create();
    const testCaseId = "123e4567-e89b-12d3-a456-426614174001";
    const older = await generator.tests.createTest({
      launchId: launch.id,
      testCaseId,
      parametersHash: "6a6cd8dd-3dd7-4804-b98b-ce70cfb93496",
      externalParametersHash: "409cb2f4-2785-4a22-a55a-38d00cf3c619",
      statusId: DEFAULT_TEST_STATUSES.FAILED.id,
      finishedTimestamp: new Date("2026-01-01T00:00:00.000Z"),
    });
    const newer = await generator.tests.createTest({
      launchId: launch.id,
      testCaseId,
      parametersHash: "7b7de9ee-4ee8-4915-c09c-df81d0c04507",
      externalParametersHash: "44fc3efe-0d5d-448c-9778-e76ccc9446e7",
      statusId: DEFAULT_TEST_STATUSES.PASSED.id,
      finishedTimestamp: new Date("2026-02-01T00:00:00.000Z"),
    });

    const limit = 10;
    const offset = 0;

    const byCase = await client.findTests({
      query: {
        launchId: launch.id,
        uniqueness: "testCaseId",
        limit,
        offset,
      },
    });

    expect(byCase).toEqual({
      headers: expect.anything(),
      status: 200,
      body: {
        pagination: {
          total: 1,
          limit,
          offset,
        },
        items: [testToEntity(newer)],
      },
    });

    const byParams = await client.findTests({
      query: {
        launchId: launch.id,
        uniqueness: "params",
        limit,
        offset,
      },
    });

    expect(byParams.status).toEqual(200);
    if (byParams.status !== 200) {
      return;
    }
    expect(byParams.body.pagination.total).toEqual(2);
    expect(byParams.body.items.map((item) => item.id).sort()).toEqual(
      [older.id, newer.id].sort(),
    );
  });

  test("by entityType", async () => {
    const launch = await generator.launches.create();
    const setup = await generator.tests.createSetup({
      launchId: launch.id,
    });
    const test = await generator.tests.createTest({ launchId: launch.id });
    const teardown = await generator.tests.createTeardown({
      launchId: launch.id,
    });

    const limit = 10;
    const offset = 0;

    const response = await client.findTests({
      query: {
        entityTypes: ["setup"],
        launchId: launch.id,
        limit,
        offset,
      },
    });

    expect(response).toEqual({
      headers: expect.anything(),
      status: 200,
      body: {
        pagination: {
          total: 1,
          limit,
          offset,
        },
        items: [setupToEntity(setup)],
      },
    });

    const response2 = await client.findTests({
      query: { entityTypes: ["test"], launchId: launch.id, limit, offset },
    });

    expect(response2).toEqual({
      headers: expect.anything(),
      status: 200,
      body: {
        pagination: {
          total: 1,
          limit,
          offset,
        },
        items: [testToEntity(test)],
      },
    });

    const response3 = await client.findTests({
      query: {
        entityTypes: ["teardown"],
        launchId: launch.id,
        limit,
        offset,
      },
    });

    expect(response3).toEqual({
      headers: expect.anything(),
      status: 200,
      body: {
        pagination: {
          total: 1,
          limit,
          offset,
        },
        items: [teardownToEntity(teardown)],
      },
    });
  });

  test("by name contains", async () => {
    const launch = await generator.launches.create();
    const test1 = await generator.tests.createTest({
      launchId: launch.id,
      name: "Test Entity 1",
    });
    const test2 = await generator.tests.createTest({
      launchId: launch.id,
      name: "Another Test Entity",
    });

    const limit = 10;
    const offset = 0;

    const response = await client.findTests({
      query: { "name~cnt": "Test", launchId: launch.id, limit, offset },
    });

    expect(response).toEqual({
      headers: expect.anything(),
      status: 200,
      body: {
        pagination: {
          total: 2,
          limit,
          offset,
        },
        items: [testToEntity(test2), testToEntity(test1)],
      },
    });

    const response2 = await client.findTests({
      query: { "name~cnt": "Another", launchId: launch.id, limit, offset },
    });

    expect(response2).toEqual({
      headers: expect.anything(),
      status: 200,
      body: {
        pagination: {
          total: 1,
          limit,
          offset,
        },
        items: [testToEntity(test2)],
      },
    });
  });

  test("by statusIds", async () => {
    const launch = await generator.launches.create();
    const passedTest = await generator.tests.createTest({
      launchId: launch.id,
      statusId: DEFAULT_TEST_STATUSES.PASSED.id,
    });
    const failedTest = await generator.tests.createTest({
      launchId: launch.id,
      statusId: DEFAULT_TEST_STATUSES.FAILED.id,
    });
    const productBugTest = await generator.tests.createTest({
      launchId: launch.id,
      statusId: DEFAULT_TEST_STATUSES.PRODUCT_BUG.id,
    });

    // Record that should be filtered out (no status)
    await generator.tests.createTest({
      launchId: launch.id,
      statusId: undefined,
    });

    const limit = 10;
    const offset = 0;

    // Test filtering by single status ID
    const response1 = await client.findTests({
      query: {
        statusIds: [DEFAULT_TEST_STATUSES.PASSED.id],
        launchId: launch.id,
        limit,
        offset,
      },
    });

    expect(response1).toEqual({
      headers: expect.anything(),
      status: 200,
      body: {
        pagination: {
          total: 1,
          limit,
          offset,
        },
        items: [testToEntity(passedTest)],
      },
    });

    // Test filtering by multiple status IDs
    const response2 = await client.findTests({
      query: {
        statusIds: [
          DEFAULT_TEST_STATUSES.FAILED.id,
          DEFAULT_TEST_STATUSES.PRODUCT_BUG.id,
        ],
        launchId: launch.id,
        limit,
        offset,
      },
    });

    expect(response2).toEqual({
      headers: expect.anything(),
      status: 200,
      body: {
        pagination: {
          total: 2,
          limit,
          offset,
        },
        items: [testToEntity(productBugTest), testToEntity(failedTest)],
      },
    });
  });
});

const setupToEntity = (entity: Setup): TestEntity => {
  return {
    launchId: entity.launchId,
    entityType: "setup",
    id: entity.id,
    name: entity.name,
    startedTimestamp: entity.startedTimestamp,
    ...(entity.finishedTimestamp
      ? { finishedTimestamp: entity.finishedTimestamp }
      : undefined),
    ...(entity.statusId ? { statusId: entity.statusId } : undefined),
    testCaseId: entity.testCaseId,
    parametersHash: entity.parametersHash,
    externalParametersHash: entity.externalParametersHash,
    attributes: entity.attributes,
    behavior: entity.behavior,
    language: entity.language,
    codeRef: entity.codeRef,
    createdTimestamp: entity.createdTimestamp,
    createdByUserId: entity.createdByUserId,
    updatedTimestamp: entity.updatedTimestamp,
    updatedByUserId: entity.updatedByUserId,
  };
};

const testToEntity = (entity: Test): TestEntity => {
  return {
    launchId: entity.launchId,
    entityType: "test",
    id: entity.id,
    name: entity.name,
    startedTimestamp: entity.startedTimestamp,
    ...(entity.finishedTimestamp
      ? { finishedTimestamp: entity.finishedTimestamp }
      : undefined),
    ...(entity.statusId ? { statusId: entity.statusId } : undefined),
    testCaseId: entity.testCaseId,
    parametersHash: entity.parametersHash,
    externalParametersHash: entity.externalParametersHash,
    attributes: entity.attributes,
    behavior: entity.behavior,
    language: entity.language,
    codeRef: entity.codeRef,
    createdTimestamp: entity.createdTimestamp,
    createdByUserId: entity.createdByUserId,
    updatedTimestamp: entity.updatedTimestamp,
    updatedByUserId: entity.updatedByUserId,
  };
};

const teardownToEntity = (entity: Teardown): TestEntity => {
  return {
    launchId: entity.launchId,
    entityType: "teardown",
    id: entity.id,
    name: entity.name,
    startedTimestamp: entity.startedTimestamp,
    ...(entity.finishedTimestamp
      ? { finishedTimestamp: entity.finishedTimestamp }
      : undefined),
    ...(entity.statusId ? { statusId: entity.statusId } : undefined),
    testCaseId: entity.testCaseId,
    parametersHash: entity.parametersHash,
    externalParametersHash: entity.externalParametersHash,
    attributes: entity.attributes,
    behavior: entity.behavior,
    language: entity.language,
    codeRef: entity.codeRef,
    createdTimestamp: entity.createdTimestamp,
    createdByUserId: entity.createdByUserId,
    updatedTimestamp: entity.updatedTimestamp,
    updatedByUserId: entity.updatedByUserId,
  };
};

type TestEntity = FindTestsResponse["items"][0];
type Setup = CreateTestResponse;
type Test = CreateTestResponse;
type Teardown = CreateTestResponse;
