import { CoreEntititesGenerator } from "@total-report/core-entities-generator/core-entities";
import { expect } from "earl";
import { describe, test } from "mocha";
import { loginVerifiedTestUser } from "../../tools/auth.js";
import type { VerifiedTestUserSession } from "../../tools/auth.js";
import "../../tools/earl-extensions.js";

describe("test attributes", () => {
  let client: VerifiedTestUserSession["client"];
  let generator: CoreEntititesGenerator;

  before(async () => {
    ({ client, generator } = await loginVerifiedTestUser());
  });

  beforeEach(async () => {
    await generator.launches.deleteAll();
  });

  test("create stores keyed and keyless attributes", async () => {
    const launch = await generator.launches.create();
    const created = await generator.tests.createTest({
      launchId: launch.id,
      attributes: [
        { key: "owner", value: "qa" },
        { value: "flaky" },
      ],
    });

    expect(created.attributes).toEqual([
      { key: "owner", value: "qa" },
      { value: "flaky" },
    ]);

    const read = await client.readTest({ params: { id: created.id } });
    expect(read).toEqual({
      headers: expect.anything(),
      status: 200,
      body: created,
    });
  });

  test("find by attr matches key=value and keyless tags", async () => {
    const launch = await generator.launches.create();
    const matching = await generator.tests.createTest({
      launchId: launch.id,
      attributes: [
        { key: "owner", value: "qa" },
        { value: "flaky" },
      ],
    });
    await generator.tests.createTest({
      launchId: launch.id,
      attributes: [
        { key: "owner", value: "dev" },
        { value: "flaky" },
      ],
    });
    await generator.tests.createTest({
      launchId: launch.id,
      attributes: [{ key: "owner", value: "qa" }],
    });

    const byPair = await client.findTests({
      query: {
        launchId: launch.id,
        attr: ["owner=qa"],
        limit: 10,
        offset: 0,
      },
    });
    expect(byPair.status).toEqual(200);
    if (byPair.status !== 200) {
      throw new Error("Expected findTests to return 200");
    }
    expect(byPair.body.pagination.total).toEqual(2);
    expect(
      byPair.body.items.every((item) =>
        item.attributes.some(
          (attribute) => attribute.key === "owner" && attribute.value === "qa",
        ),
      ),
    ).toEqual(true);
    expect(byPair.body.items.some((item) => item.id === matching.id)).toEqual(
      true,
    );

    const byTagAndPair = await client.findTests({
      query: {
        launchId: launch.id,
        attr: ["owner=qa", "flaky"],
        limit: 10,
        offset: 0,
      },
    });
    expect(byTagAndPair).toEqual({
      headers: expect.anything(),
      status: 200,
      body: {
        pagination: { total: 1, limit: 10, offset: 0 },
        items: [matching],
      },
    });
  });

  test("patch replaces attributes", async () => {
    const created = await generator.tests.createTest({
      attributes: [{ key: "owner", value: "qa" }],
    });

    const patched = await client.patchTest({
      params: { id: created.id },
      body: {
        attributes: [{ value: "quarantine" }],
      },
    });

    expect(patched).toEqual({
      headers: expect.anything(),
      status: 200,
      body: {
        ...created,
        attributes: [{ value: "quarantine" }],
        updatedTimestamp: expect.isCloseToNow(60_000),
      },
    });
  });
});
