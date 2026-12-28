import { TestsGenerator } from "@total-report/core-entities-generator/test";
import { TestStepsGenerator } from "@total-report/core-entities-generator/test-step";
import { expect } from "earl";
import { describe, test } from "mocha";
import { loginVerifiedTestUser } from "../../tools/auth.js";
import type { VerifiedTestUserSession } from "../../tools/auth.js";
import "../../tools/earl-extensions.js";

let client: VerifiedTestUserSession["client"];
let userId: number;

before(async () => {
  ({ client, userId } = await loginVerifiedTestUser());
});

const types: ("beforeTest" | "test" | "afterTest")[] = [
  "beforeTest",
  "test",
  "afterTest",
];

types.forEach((type: "beforeTest" | "test" | "afterTest") =>
  describe("patch " + type + " step", () => {
    test("by id", async () => {
      const test = await new TestsGenerator(client).create({
        entityType: type,
      });
      const testStep = await new TestStepsGenerator(client).create({
        testId: test.id,
        name: "Step 1",
        startedTimestamp: new Date("2024-07-21T06:52:35Z"),
        finishedTimestamp: new Date("2024-07-21T06:53:21Z"),
        isSuccessful: false,
      });

      const response = await client.patchTestStep({
        params: { id: testStep.id },
        body: {
          name: "Step 2",
          startedTimestamp: new Date("2024-07-21T06:53:35Z"),
          finishedTimestamp: new Date("2024-07-21T06:54:21Z"),
          isSuccessful: true,
        },
      });

      expect(response).toEqual({
        headers: expect.anything(),
        status: 200,
        body: {
          testId: test.id,
          id: testStep.id,
          name: "Step 2",
          startedTimestamp: new Date("2024-07-21T06:53:35Z").toISOString(),
          finishedTimestamp: new Date("2024-07-21T06:54:21Z").toISOString(),
          isSuccessful: true,
          createdTimestamp: expect.isCloseToNow(60_000),
          createdByUserId: userId,
          updatedTimestamp: expect.isCloseToNow(60_000),
          updatedByUserId: userId,
        },
      });
    });
  }),
);
