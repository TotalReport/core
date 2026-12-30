import { TestsGenerator } from "@total-report/core-entities-generator/test";
import { newUuidV7 } from "@total-report/core-entities-generator/utils";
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

const types: ("setup" | "test" | "teardown")[] = ["setup", "test", "teardown"];

types.forEach((type: "setup" | "test" | "teardown") =>
  describe("create " + type + " step", () => {
    test("with all fields", async () => {
      const test = await new TestsGenerator(client).create({
        entityType: type,
      });
      const stepId = newUuidV7();
      const response = await client.createTestStep({
        body: {
          id: stepId,
          name: "Step 1",
          testId: test.id,
          startedTimestamp: new Date("2024-07-21T06:52:35Z"),
          finishedTimestamp: new Date("2024-07-21T06:53:21Z"),
          isSuccessful: false,
          process: "Process 1",
          thread: "Thread 1",
        },
      });

      expect(response).toEqual({
        headers: expect.anything(),
        status: 201,
        body: {
          testId: test.id,
          id: stepId,
          name: "Step 1",
          startedTimestamp: new Date("2024-07-21T06:52:35Z").toISOString(),
          finishedTimestamp: new Date("2024-07-21T06:53:21Z").toISOString(),
          isSuccessful: false,
          process: "Process 1",
          thread: "Thread 1",
          createdTimestamp: expect.isCloseToNow(60_000),
          createdByUserId: userId,
          updatedTimestamp: expect.isCloseToNow(60_000),
          updatedByUserId: userId,
        },
      });
    });

    test("with minimum fields", async () => {
      const test = await new TestsGenerator(client).create({
        entityType: type,
      });
      const stepId = newUuidV7();
      const response = await client.createTestStep({
        body: {
          id: stepId,
          startedTimestamp: new Date("2024-07-21T06:52:35Z"),
          name: "Step 1",
          testId: test.id,
        },
      });

      expect(response).toEqual({
        headers: expect.anything(),
        status: 201,
        body: {
          testId: test.id,
          id: stepId,
          name: "Step 1",
          startedTimestamp: new Date("2024-07-21T06:52:35Z").toISOString(),
          createdTimestamp: expect.isCloseToNow(60_000),
          createdByUserId: userId,
          updatedTimestamp: expect.isCloseToNow(60_000),
          updatedByUserId: userId,
        },
      });
    });
  }),
);

describe("create test step ID", () => {
  test("rejects an ID that is not UUIDv7", async () => {
    const testEntity = await new TestsGenerator(client).create({
      entityType: "test",
    });
    const response = await client.createTestStep({
      body: {
        id: "550e8400-e29b-41d4-a716-446655440000",
        name: "Step 1",
        testId: testEntity.id,
        startedTimestamp: new Date("2024-07-21T06:52:35Z"),
      },
    });
    expect(response.status).toEqual(400);
  });
});
