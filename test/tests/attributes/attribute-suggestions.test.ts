import { CoreEntititesGenerator } from "@total-report/core-entities-generator/core-entities";
import { newUuidV7 } from "@total-report/core-entities-generator/utils";
import { expect } from "earl";
import { before, describe, test } from "mocha";
import { loginVerifiedTestUser } from "../../tools/auth.js";
import type { VerifiedTestUserSession } from "../../tools/auth.js";

describe("attribute suggestions", () => {
  let client: VerifiedTestUserSession["client"];
  let generator: CoreEntititesGenerator;
  let prefix: string;

  before(async () => {
    ({ client, generator } = await loginVerifiedTestUser());
  });

  beforeEach(() => {
    prefix = `sg${newUuidV7().replaceAll("-", "").slice(-10)}`;
  });

  test("launch keys are distinct, sorted, and matched by case-insensitive prefix", async () => {
    await generator.launches.create({
      attributes: [
        { key: `${prefix}env`, value: "ci" },
        { key: `${prefix}browser`, value: "chrome" },
      ],
    });
    await generator.launches.create({
      attributes: [{ key: `${prefix}env`, value: "dev" }],
    });

    const all = await client.findLaunchAttributeKeys({
      query: { search: prefix },
    });
    expect(all).toEqual({
      headers: expect.anything(),
      status: 200,
      body: { items: [`${prefix}browser`, `${prefix}env`] },
    });

    const byPrefix = await client.findLaunchAttributeKeys({
      query: { search: `${prefix.toUpperCase()}E` },
    });
    expect(byPrefix.body).toEqual({ items: [`${prefix}env`] });

    const limited = await client.findLaunchAttributeKeys({
      query: { search: prefix, limit: 1 },
    });
    expect(limited.body).toEqual({ items: [`${prefix}browser`] });
  });

  test("launch values are scoped to the key, and keyless tags have no key", async () => {
    const key = `${prefix}env`;
    await generator.launches.create({
      attributes: [
        { key, value: "ci" },
        { key, value: "dev" },
        { value: `${prefix}Nightly` },
      ],
    });
    await generator.launches.create({
      attributes: [{ key, value: "ci" }, { value: `${prefix}Nightly` }],
    });

    const values = await client.findLaunchAttributeValues({ query: { key } });
    expect(values.body).toEqual({ items: ["ci", "dev"] });

    const byPrefix = await client.findLaunchAttributeValues({
      query: { key, search: "C" },
    });
    expect(byPrefix.body).toEqual({ items: ["ci"] });

    const tags = await client.findLaunchAttributeValues({
      query: { search: prefix.toUpperCase() },
    });
    expect(tags.body).toEqual({ items: [`${prefix}Nightly`] });
  });

  test("each entity type only suggests its own attributes", async () => {
    const launch = await generator.launches.create({
      attributes: [{ key: `${prefix}launch`, value: "x" }],
    });
    const testEntity = await generator.tests.createTest({
      launchId: launch.id,
      attributes: [{ key: `${prefix}test`, value: "y" }],
    });

    const typeId = `sg${Date.now().toString(36)}`;
    const createdType = await client.createArtifactType({
      body: { id: typeId, title: "Suggestions", schema: { type: "object" } },
    });
    expect(createdType.status).toEqual(201);
    const artifact = await client.createTestArtifact({
      body: {
        id: newUuidV7(),
        testId: testEntity.id,
        typeId,
        name: "Artifact",
        payload: {},
        attributes: [{ key: `${prefix}artifact`, value: "z" }],
      },
    });
    expect(artifact.status).toEqual(201);

    const launchKeys = await client.findLaunchAttributeKeys({
      query: { search: prefix },
    });
    expect(launchKeys.body).toEqual({ items: [`${prefix}launch`] });

    const testKeys = await client.findTestAttributeKeys({
      query: { search: prefix },
    });
    expect(testKeys.body).toEqual({ items: [`${prefix}test`] });

    const artifactKeys = await client.findTestArtifactAttributeKeys({
      query: { search: prefix },
    });
    expect(artifactKeys.body).toEqual({ items: [`${prefix}artifact`] });

    const artifactValues = await client.findTestArtifactAttributeValues({
      query: { key: `${prefix}artifact` },
    });
    expect(artifactValues.body).toEqual({ items: ["z"] });
  });

  test("a shared attribute stays suggested until no entity uses it", async () => {
    const key = `${prefix}shared`;
    const first = await generator.launches.create({
      attributes: [{ key, value: "v" }],
    });
    const second = await generator.launches.create({
      attributes: [{ key, value: "v" }],
    });

    await client.patchLaunch({
      params: { id: first.id },
      body: { attributes: [] },
    });
    const stillUsed = await client.findLaunchAttributeKeys({
      query: { search: key },
    });
    expect(stillUsed.body).toEqual({ items: [key] });

    await client.patchLaunch({
      params: { id: second.id },
      body: { attributes: [] },
    });
    const unused = await client.findLaunchAttributeKeys({
      query: { search: key },
    });
    expect(unused.body).toEqual({ items: [] });
  });

  test("search treats LIKE wildcards literally", async () => {
    await generator.launches.create({
      attributes: [
        { key: `${prefix}a_b`, value: "1" },
        { key: `${prefix}axb`, value: "2" },
      ],
    });

    const found = await client.findLaunchAttributeKeys({
      query: { search: `${prefix}a_` },
    });
    expect(found.body).toEqual({ items: [`${prefix}a_b`] });
  });
});
