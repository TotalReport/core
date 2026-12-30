import { CoreEntititesGenerator } from "@total-report/core-entities-generator/core-entities";
import { newUuidV7 } from "@total-report/core-entities-generator/utils";
import { DEFAULT_TEST_STATUSES } from "@total-report/core-schema/constants";
import type { CreateTestData } from "@total-report/core-contract/client";
import { expect } from "earl";
import { describe, test } from "mocha";
import { loginVerifiedTestUser } from "../../tools/auth.js";
import type { VerifiedTestUserSession } from "../../tools/auth.js";
import "../../tools/earl-extensions.js";
import { expect_toBe } from "../../tools/utils.js";
import { RemoveNullishProps } from "../../tools/utils.js";
let client: VerifiedTestUserSession["client"];
let generator: CoreEntititesGenerator;
let userId: number;

before(async () => {
  ({ client, generator, userId } = await loginVerifiedTestUser());
});

const types: ("setup" | "test" | "teardown")[] = ["setup", "test", "teardown"];

types.forEach((type: "setup" | "test" | "teardown") =>
  describe(`create ${type}`, () => {
    test("with minimum fields", async () => {
      const launch = await generator.launches.create();
      const request: CreateTestRequestBodyRequiredFields = {
        id: newUuidV7(),
        name: "New test",
        launchId: launch.id,
        startedTimestamp: new Date("2024-07-21T06:52:32Z"),
        entityType: type,
      };

      const response = await client.createTest({ body: request });

      expect(response).toEqual({
        status: 201,
        headers: expect.anything(),
        body: {
          id: request.id,
          entityType: type,
          name: request.name,
          startedTimestamp: request.startedTimestamp.toISOString(),
          launchId: launch.id,
          parametersHash: "bbb93ef2-6e3c-101f-f11c-dd21cab08a94",
          testCaseId: "a82e0cae-7b09-c036-14ef-82daed8fa042",
          externalParametersHash: "bbb93ef2-6e3c-101f-f11c-dd21cab08a94",
          attributes: [],
          behavior: "",
          language: "",
          codeRef: "",
          createdTimestamp: expect.isCloseToNow(60_000),
          createdByUserId: userId,
          updatedTimestamp: expect.isCloseToNow(60_000),
          updatedByUserId: userId,
        },
      });
    });

    test("with all fields", async () => {
      const launch = await generator.launches.create();
      const request: CreateTestRequestBodyAllFieldsRequired = {
        id: newUuidV7(),
        launchId: launch.id,
        entityType: type,
        name: "New test",
        startedTimestamp: new Date("2024-07-21T06:52:32Z"),
        finishedTimestamp: new Date("2024-07-21T06:53:21Z"),
        statusId: DEFAULT_TEST_STATUSES.PASSED.id,
        parameters: [
          {
            name: "Argument1",
            type: "String",
            value: "value1",
          },
          {
            name: "Argument2",
            type: "Integer",
            value: "value2",
          },
        ],
        externalParameters: [
          {
            name: "ExternalArgument1",
            type: "String",
            value: "value1",
          },
          {
            name: "ExternalArgument2",
            type: "Integer",
            value: "value2",
          },
        ],
        testCaseId: "bbb93ef2-6e3c-101f-f11c-dd21cab08a95",
        parametersHash: "bbb93ef2-6e3c-101f-f11c-dd21cab08a96",
        externalParametersHash: "bbb93ef2-6e3c-101f-f11c-dd21cab08a94",
        attributes: [
          { key: "env", value: "ci" },
          { value: "smoke" },
        ],
        behavior: "Checkout/Cart",
      };

      const response = await client.createTest({ body: request });

      expect(response).toEqual({
        status: 201,
        headers: expect.anything(),
        body: {
          id: request.id,
          entityType: type,
          name: request.name,
          startedTimestamp: request.startedTimestamp.toISOString(),
          finishedTimestamp: request.finishedTimestamp.toISOString(),
          statusId: request.statusId,
          launchId: launch.id,
          parameters: request.parameters,
          externalParameters: request.externalParameters,
          parametersHash: request.parametersHash,
          testCaseId: request.testCaseId,
          externalParametersHash: request.externalParametersHash,
          attributes: request.attributes,
          behavior: "Checkout/Cart",
          language: "",
          codeRef: "",
          createdTimestamp: expect.isCloseToNow(60_000),
          createdByUserId: userId,
          updatedTimestamp: expect.isCloseToNow(60_000),
          updatedByUserId: userId,
        },
      });
    });

    test("testCaseId is different for different names if not provided", async () => {
      const launch = await generator.launches.create();

      const test1 = await client.createTest({
        body: {
          id: newUuidV7(),
          entityType: type,
          name: "Test1",
          launchId: launch.id,
          startedTimestamp: new Date("2024-07-21T06:52:32Z"),
        },
      });

      expect_toBe(test1.status, 201);

      const test2 = await client.createTest({
        body: {
          id: newUuidV7(),
          entityType: type,
          name: "Test2",
          launchId: launch.id,
          startedTimestamp: new Date("2024-07-21T06:52:32Z"),
        },
      });

      expect_toBe(test2.status, 201);

      expect(test1.body.testCaseId).not.toEqual(test2.body.testCaseId);
    });

    test("with parameters, but without parametersHash", async () => {
      const launch = await generator.launches.create();
      const request: CreateTestRequestBody = {
        id: newUuidV7(),
        name: "New test",
        entityType: type,
        startedTimestamp: new Date("2024-07-21T06:52:32Z"),
        launchId: launch.id,
        parameters: [
          {
            name: "Argument1",
            type: "String",
            value: "value1",
          },
          {
            name: "Argument2",
            type: "Integer",
            value: "value2",
          },
        ],
      };

      const response = await client.createTest({ body: request });

      expect(response).toEqual({
        status: 201,
        headers: expect.anything(),
        body: {
          id: request.id,
          entityType: type,
          name: "New test",
          startedTimestamp: request.startedTimestamp.toISOString(),
          launchId: launch.id,
          parameters: [
            {
              name: "Argument1",
              type: "String",
              value: "value1",
            },
            {
              name: "Argument2",
              type: "Integer",
              value: "value2",
            },
          ],
          parametersHash: "d5a4cc62-597d-4a85-6860-b5cbea7b529e",
          testCaseId: "a82e0cae-7b09-c036-14ef-82daed8fa042",
          externalParametersHash: "bbb93ef2-6e3c-101f-f11c-dd21cab08a94",
          attributes: [],
          behavior: "",
          language: "",
          codeRef: "",
          createdTimestamp: expect.isCloseToNow(60_000),
          createdByUserId: userId,
          updatedTimestamp: expect.isCloseToNow(60_000),
          updatedByUserId: userId,
        },
      });
    });

    test("parameters hash is same for same parameters", async () => {
      const testsGenerator = generator.tests;
      const testsArguments: Argument[] = [
        {
          name: "Argument1",
          type: "String",
          value: "value1",
        },
        {
          name: "Argument2",
          type: "Integer",
          value: "value2",
        },
      ];

      const first = await testsGenerator.create({
        entityType: type,
        parameters: testsArguments,
      });
      const second = await testsGenerator.create({
        entityType: type,
        parameters: testsArguments,
      });

      expect(first.parametersHash).toEqual(second.parametersHash);
    });

    test("parameters hash is different for different parameters", async () => {
      const testsGenerator = generator.tests;
      const testsArguments1: Argument[] = [
        {
          name: "Argument1",
          type: "String",
          value: "value1",
        },
        {
          name: "Argument2",
          type: "Integer",
          value: "value2",
        },
      ];

      const testsArguments2: Argument[] = [
        {
          name: "Argument1",
          type: "String",
          value: "value1",
        },
        {
          name: "Argument3",
          type: "Integer",
          value: "value2",
        },
      ];

      const first = await testsGenerator.create({
        entityType: type,
        parameters: testsArguments1,
      });
      const second = await testsGenerator.create({
        entityType: type,
        parameters: testsArguments2,
      });

      expect(first.parametersHash).not.toEqual(second.parametersHash);
    });
  }),
);

describe("create test ID", () => {
  test("rejects an ID that is not UUIDv7", async () => {
    const launch = await generator.launches.create();
    const response = await client.createTest({
      body: {
        id: "550e8400-e29b-41d4-a716-446655440000",
        name: "New test",
        launchId: launch.id,
        startedTimestamp: new Date("2024-07-21T06:52:32Z").toISOString(),
        entityType: "test",
      },
    });
    expect(response.status).toEqual(400);
  });
});

describe("removed entity types", () => {
  ["beforeTest", "afterTest"].forEach((type) =>
    test(`rejects ${type}`, async () => {
      const launch = await generator.launches.create();
      const created = await client.createTest({
        body: {
          id: newUuidV7(),
          name: "New test",
          launchId: launch.id,
          startedTimestamp: new Date("2024-07-21T06:52:32Z").toISOString(),
          entityType: type as never,
        },
      });
      expect(created.status).toEqual(400);

      const found = await client.findTests({
        query: { entityTypes: [type as never] },
      });
      expect(found.status).toEqual(400);
    }),
  );
});

type CreateTestRequestBodyRequiredFields =
  RemoveNullishProps<CreateTestRequestBody>;
type CreateTestRequestBodyAllFieldsRequired = Required<CreateTestRequestBody>;
type Argument = NonNullable<CreateTestRequestBody["parameters"]>[0];
type CreateTestRequestBody = CreateTestRequest["body"];
type CreateTestRequest = { body: NonNullable<CreateTestData["body"]> };
