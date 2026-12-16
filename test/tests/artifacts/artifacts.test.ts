import { CoreEntititesGenerator } from "@total-report/core-entities-generator/core-entities";
import { newUuidV7 } from "@total-report/core-entities-generator/utils";
import { expect } from "earl";
import { before, describe, test } from "mocha";
import { loginVerifiedTestUser } from "../../tools/auth.js";
import type { VerifiedTestUserSession } from "../../tools/auth.js";

let client: VerifiedTestUserSession["client"];
let generator: CoreEntititesGenerator;

const tinybenchSchema = {
  type: "object",
  additionalProperties: false,
  required: ["hz", "mean"],
  properties: {
    hz: { type: "number" },
    mean: { type: "number" },
    rme: { type: "number" },
  },
};

before(async () => {
  ({ client, generator } = await loginVerifiedTestUser());
});

describe("artifacts", () => {
  test("declares a type, stores repeats, and searches by type and attributes", async () => {
    const typeId = `tb${Date.now().toString(36)}`;
    const createdType = await client.createArtifactType({
      body: {
        id: typeId,
        title: "Tinybench",
        schema: tinybenchSchema,
      },
    });
    expect(createdType.status).toEqual(201);
    if (createdType.status !== 201) {
      return;
    }
    expect(createdType.body.id).toEqual(typeId);
    expect(createdType.body.schema).toEqual(tinybenchSchema);

    const patched = await client.patchArtifactType({
      params: { id: typeId },
      body: { title: "Tinybench results" },
    });
    expect(patched.status).toEqual(200);
    if (patched.status !== 200) {
      return;
    }
    expect(patched.body.title).toEqual("Tinybench results");
    expect(patched.body.schema).toEqual(tinybenchSchema);

    const launch = await generator.launches.create();
    const testEntity = await generator.tests.createTest({
      launchId: launch.id,
      attributes: [
        { key: "bench", value: "parse" },
        { key: "suite", value: "nightly" },
      ],
    });

    const firstId = newUuidV7();
    const first = await client.createTestArtifact({
      body: {
        id: firstId,
        testId: testEntity.id,
        typeId,
        name: "Parse",
        payload: { hz: 1000, mean: 0.001 },
        attributes: [{ key: "bench", value: "parse" }],
      },
    });
    expect(first.status).toEqual(201);
    if (first.status !== 201) {
      return;
    }
    expect(first.body.testId).toEqual(testEntity.id);
    expect(first.body.launchId).toEqual(launch.id);
    expect(first.body.correlationId).toEqual(testEntity.correlationId);
    expect(first.body.attributes).toEqual([{ key: "bench", value: "parse" }]);

    const duplicateId = await client.createTestArtifact({
      body: {
        id: firstId,
        testId: testEntity.id,
        typeId,
        name: "Parse",
        payload: { hz: 1100, mean: 0.0009 },
        attributes: [{ key: "bench", value: "parse" }],
      },
    });
    expect(duplicateId.status).toEqual(409);

    const notV7 = await client.createTestArtifact({
      body: {
        id: "550e8400-e29b-41d4-a716-446655440000",
        testId: testEntity.id,
        typeId,
        name: "Parse",
        payload: { hz: 1200, mean: 0.0008 },
        attributes: [{ key: "bench", value: "parse" }],
      },
    });
    expect(notV7.status).toEqual(400);

    const invalidPayload = await client.createTestArtifact({
      body: {
        id: newUuidV7(),
        testId: testEntity.id,
        typeId,
        name: "Parse",
        payload: { hz: "fast" },
        attributes: [],
      },
    });
    expect(invalidPayload.status).toEqual(400);

    const second = await client.createTestArtifact({
      body: {
        id: newUuidV7(),
        testId: testEntity.id,
        typeId,
        name: "Parse",
        payload: { hz: 1100, mean: 0.0009 },
        attributes: [{ key: "bench", value: "parse" }],
      },
    });
    expect(second.status).toEqual(201);

    const other = await client.createTestArtifact({
      body: {
        id: newUuidV7(),
        testId: testEntity.id,
        typeId,
        name: "Startup",
        payload: { hz: 50, mean: 0.02 },
        attributes: [{ key: "bench", value: "startup" }],
      },
    });
    expect(other.status).toEqual(201);

    const byTypeAndAttr = await client.findTestArtifacts({
      query: {
        typeId,
        attr: ["bench=parse"],
        limit: 10,
        offset: 0,
      },
    });
    expect(byTypeAndAttr.status).toEqual(200);
    if (byTypeAndAttr.status !== 200) {
      return;
    }
    expect(byTypeAndAttr.body.pagination.total).toEqual(2);
    expect(
      byTypeAndAttr.body.items.every(
        (item) =>
          item.typeId === typeId &&
          item.attributes.some(
            (attribute) =>
              attribute.key === "bench" && attribute.value === "parse",
          ),
      ),
    ).toEqual(true);

    // Parent test has suite=nightly; artifacts do not. Must not match.
    const byTestAttrOnly = await client.findTestArtifacts({
      query: {
        typeId,
        attr: ["suite=nightly"],
        limit: 10,
        offset: 0,
      },
    });
    expect(byTestAttrOnly.status).toEqual(200);
    if (byTestAttrOnly.status === 200) {
      expect(byTestAttrOnly.body.pagination.total).toEqual(0);
    }

    const byTestId = await client.findTestArtifacts({
      query: {
        testId: testEntity.id,
        limit: 10,
        offset: 0,
      },
    });
    expect(byTestId.status).toEqual(200);
    if (byTestId.status === 200) {
      expect(byTestId.body.pagination.total).toEqual(3);
    }

    const read = await client.readTestArtifact({
      params: { id: firstId },
    });
    expect(read.status).toEqual(200);
    if (read.status === 200) {
      expect(read.body.payload).toEqual({ hz: 1000, mean: 0.001 });
    }

    const stillUsed = await client.deleteArtifactType({
      params: { id: typeId },
    });
    expect(stillUsed.status).toEqual(400);

    const deleted = await client.deleteTestArtifact({
      params: { id: firstId },
    });
    expect(deleted.status).toEqual(204);

    if (second.status === 201) {
      await client.deleteTestArtifact({ params: { id: second.body.id } });
    }
    if (other.status === 201) {
      await client.deleteTestArtifact({ params: { id: other.body.id } });
    }

    const removedType = await client.deleteArtifactType({
      params: { id: typeId },
    });
    expect(removedType.status).toEqual(204);
  });

  test("rejects invalid type schemas", async () => {
    const remoteRef = await client.createArtifactType({
      body: {
        id: `bad${Date.now().toString(36)}`,
        title: "Bad",
        schema: {
          type: "object",
          properties: {
            nested: { $ref: "https://example.com/schema.json" },
          },
        },
      },
    });
    expect(remoteRef.status).toEqual(400);

    const notObject = await client.createArtifactType({
      body: {
        id: `num${Date.now().toString(36)}`,
        title: "Number",
        schema: { type: "number" },
      },
    });
    expect(notObject.status).toEqual(400);
  });

  test("cascade deletes artifacts when the test is deleted", async () => {
    const typeId = `cd${Date.now().toString(36)}`;
    const createdType = await client.createArtifactType({
      body: {
        id: typeId,
        title: "Cascade",
        schema: {
          type: "object",
          properties: { value: { type: "number" } },
          required: ["value"],
        },
      },
    });
    expect(createdType.status).toEqual(201);

    const launch = await generator.launches.create();
    const testEntity = await generator.tests.createTest({
      launchId: launch.id,
    });
    const artifactId = newUuidV7();
    const created = await client.createTestArtifact({
      body: {
        id: artifactId,
        testId: testEntity.id,
        typeId,
        name: "value",
        payload: { value: 1 },
        attributes: [],
      },
    });
    expect(created.status).toEqual(201);

    await client.deleteTest({ params: { id: testEntity.id } });

    const missing = await client.readTestArtifact({
      params: { id: artifactId },
    });
    expect(missing.status).toEqual(404);

    const removedType = await client.deleteArtifactType({
      params: { id: typeId },
    });
    expect(removedType.status).toEqual(204);
  });
});
