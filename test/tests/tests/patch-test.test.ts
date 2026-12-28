import { CoreEntititesGenerator } from "@total-report/core-entities-generator/core-entities";
import { DEFAULT_TEST_STATUSES } from "@total-report/core-schema/constants";
import { expect } from "earl";
import { describe, test } from "mocha";
import { loginVerifiedTestUser } from "../../tools/auth.js";
import type { VerifiedTestUserSession } from "../../tools/auth.js";
import "../../tools/earl-extensions.js";

let client: VerifiedTestUserSession["client"];
let generator: CoreEntititesGenerator;

before(async () => {
  ({ client, generator } = await loginVerifiedTestUser());
});

const types: ("beforeTest" | "test" | "afterTest")[] = [
  "beforeTest",
  "test",
  "afterTest",
];

types.forEach((type: "beforeTest" | "test" | "afterTest") =>
  describe("patch " + type, () => {
    test("with all fields", async () => {
      const launch = await generator.launches.create();
      const test = await generator.tests.create({
        entityType: type,
        launchId: launch.id,
        name: "Text context 1",
        startedTimestamp: new Date("2024-07-21T06:52:35Z"),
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
      });
      const patchRequest = {
        name: "Text context 2",
        createdTimestamp: new Date("2024-08-21T06:47:32Z"),
        startedTimestamp: new Date("2024-08-21T06:51:35Z"),
        finishedTimestamp: new Date("2024-08-21T06:52:21Z"),
        statusId: DEFAULT_TEST_STATUSES.PRODUCT_BUG.id,
      };

      const patchResponse = await client.patchTest({
        params: { id: test.id },
        body: patchRequest,
      });

      expect(patchResponse).toEqual({
        headers: expect.anything(),
        status: 200,
        body: {
          entityType: type,
          launchId: test.launchId,
          id: test.id,
          name: patchRequest.name,
          startedTimestamp: patchRequest.startedTimestamp.toISOString(),
          finishedTimestamp: patchRequest.finishedTimestamp.toISOString(),
          statusId: patchRequest.statusId,
          parametersHash: test.parametersHash,
          parameters: test.parameters,
          testCaseId: test.testCaseId,
          externalParametersHash: test.externalParametersHash,
          attributes: test.attributes,
          behavior: test.behavior,
          language: test.language,
          codeRef: test.codeRef,
          createdTimestamp: test.createdTimestamp,
          createdByUserId: test.createdByUserId,
          updatedTimestamp: expect.isCloseToNow(60_000),
          updatedByUserId: test.createdByUserId,
        },
      });
    });
  }),
);
