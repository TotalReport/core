import { CoreEntititesGenerator } from "@total-report/core-entities-generator/core-entities";
import { newUuidV7 } from "@total-report/core-entities-generator/utils";
import { expect } from "earl";
import { before, describe, test } from "mocha";
import { loginVerifiedTestUser } from "../../tools/auth.js";
import type { VerifiedTestUserSession } from "../../tools/auth.js";
import "../../tools/earl-extensions.js";

let client: VerifiedTestUserSession["client"];
let generator: CoreEntititesGenerator;

before(async () => {
  ({ client, generator } = await loginVerifiedTestUser());
});

describe("test errors", () => {
  test("stores several errors on a test and on a step, ordered by createdTimestamp", async () => {
    const testEntity = await generator.tests.createTest({});
    const step = await generator.testSteps.create({
      testId: testEntity.id,
      name: "Assert",
    });
    const first = newUuidV7();
    const second = newUuidV7();
    const onStep = newUuidV7();

    const created = await client.createTestError({
      body: {
        id: second,
        testId: testEntity.id,
        name: "Later",
        message: "second",
        createdTimestamp: new Date("2024-01-01T00:00:02.000Z").toISOString(),
      },
    });
    expect(created.status).toEqual(201);

    await generator.testErrors.create({
      id: first,
      testId: testEntity.id,
      name: "Earlier",
      message: "",
      createdTimestamp: new Date("2024-01-01T00:00:01.000Z"),
    });
    await generator.testErrors.create({
      id: onStep,
      testId: testEntity.id,
      stepId: step.id,
      name: "Step",
      message: "failed assertion",
      createdTimestamp: new Date("2024-01-01T00:00:03.000Z"),
    });

    const byTest = await client.findTestErrors({
      query: { testId: testEntity.id },
    });
    expect(byTest.status).toEqual(200);
    if (byTest.status !== 200) {
      return;
    }
    expect(byTest.body.map((item) => item.id)).toEqual([first, second, onStep]);
    expect(byTest.body[0]?.message).toEqual("");
    expect(byTest.body[2]?.stepId).toEqual(step.id);

    const byStep = await client.findTestErrors({
      query: { stepId: step.id },
    });
    expect(byStep.status).toEqual(200);
    if (byStep.status !== 200) {
      return;
    }
    expect(byStep.body.map((item) => item.id)).toEqual([onStep]);
  });

  test("rejects a duplicate id, a step from another test, and a missing parent", async () => {
    const testEntity = await generator.tests.createTest({});
    const other = await generator.tests.createTest({});
    const step = await generator.testSteps.create({
      testId: other.id,
      name: "Other",
    });
    const id = newUuidV7();
    await generator.testErrors.create({
      id,
      testId: testEntity.id,
      name: "Once",
      message: "once",
      createdTimestamp: new Date("2024-01-01T00:00:00.000Z"),
    });

    const duplicate = await client.createTestError({
      body: {
        id,
        testId: testEntity.id,
        name: "Again",
        message: "again",
        createdTimestamp: new Date("2024-01-01T00:00:01.000Z").toISOString(),
      },
    });
    expect(duplicate.status).toEqual(409);

    const notV7 = await client.createTestError({
      body: {
        id: "550e8400-e29b-41d4-a716-446655440000",
        testId: testEntity.id,
        name: "Not v7",
        message: "not v7",
        createdTimestamp: new Date("2024-01-01T00:00:01.000Z").toISOString(),
      },
    });
    expect(notV7.status).toEqual(400);

    const wrongStep = await client.createTestError({
      body: {
        id: newUuidV7(),
        testId: testEntity.id,
        stepId: step.id,
        name: "Wrong",
        message: "wrong",
        createdTimestamp: new Date("2024-01-01T00:00:01.000Z").toISOString(),
      },
    });
    expect(wrongStep.status).toEqual(400);

    const missingStep = await client.createTestError({
      body: {
        id: newUuidV7(),
        testId: testEntity.id,
        stepId: "018f0000-0000-7000-8000-000000000088",
        name: "Missing",
        message: "missing",
        createdTimestamp: new Date("2024-01-01T00:00:01.000Z").toISOString(),
      },
    });
    expect(missingStep.status).toEqual(404);

    const missingTest = await client.createTestError({
      body: {
        id: newUuidV7(),
        testId: "018f0000-0000-7000-8000-000000000077",
        name: "Missing test",
        message: "missing",
        createdTimestamp: new Date("2024-01-01T00:00:01.000Z").toISOString(),
      },
    });
    expect(missingTest.status).toEqual(404);

    const neither = await client.findTestErrors({ query: {} });
    expect(neither.status).toEqual(400);
  });

  test("reads and deletes an error", async () => {
    const testEntity = await generator.tests.createTest({});
    const created = await generator.testErrors.create({
      testId: testEntity.id,
      name: "Boom",
      message: "details",
      createdTimestamp: new Date("2024-05-01T00:00:00.000Z"),
    });

    const read = await client.readTestError({ path: { id: created.id } });
    expect(read.status).toEqual(200);
    if (read.status !== 200) {
      return;
    }
    expect(read.body.name).toEqual("Boom");
    expect(read.body.stepId).toEqual(null);

    const removed = await client.deleteTestError({ path: { id: created.id } });
    expect(removed.status).toEqual(204);

    const missing = await client.readTestError({ path: { id: created.id } });
    expect(missing.status).toEqual(404);
  });
});
