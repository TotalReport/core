import { CoreEntititesGenerator } from "@total-report/core-entities-generator/core-entities";
import { newUuidV7 } from "@total-report/core-entities-generator/utils";
import { expect } from "earl";
import { describe, test } from "mocha";
import { loginVerifiedTestUser } from "../../tools/auth.js";
import type { VerifiedTestUserSession } from "../../tools/auth.js";
import "../../tools/earl-extensions.js";

describe("launch attributes", () => {
  let client: VerifiedTestUserSession["client"];
  let generator: CoreEntititesGenerator;
  let userId: number;

  before(async () => {
    ({ client, generator, userId } = await loginVerifiedTestUser());
  });

  beforeEach(async () => {
    await generator.launches.deleteAll();
  });

  test("create stores keyed and keyless attributes", async () => {
    const request = {
      id: newUuidV7(),
      name: "Attributed launch",
      startedTimestamp: new Date("2024-07-21T06:52:35Z"),
      attributes: [
        { key: "env", value: "prod" },
        { value: "nightly" },
      ],
    };

    const response = await client.createLaunch({ body: request });

    expect(response).toEqual({
      headers: expect.anything(),
      status: 201,
      body: {
        id: request.id,
        name: request.name,
        startedTimestamp: request.startedTimestamp.toISOString(),
        attributes: [
          { key: "env", value: "prod" },
          { value: "nightly" },
        ],
        createdTimestamp: expect.isCloseToNow(60_000),
        createdByUserId: userId,
        updatedTimestamp: expect.isCloseToNow(60_000),
        updatedByUserId: userId,
      },
    });
  });

  test("find by attr matches key=value and keyless tags", async () => {
    const matching = await generator.launches.create({
      name: "Match",
      attributes: [
        { key: "env", value: "prod" },
        { value: "nightly" },
      ],
    });
    await generator.launches.create({
      name: "Wrong env",
      attributes: [
        { key: "env", value: "stage" },
        { value: "nightly" },
      ],
    });
    const missingTag = await generator.launches.create({
      name: "Missing tag",
      attributes: [{ key: "env", value: "prod" }],
    });

    const byPair = await client.findLaunches({
      query: { attr: ["env=prod"], limit: 10, offset: 0 },
    });
    expect(byPair.status).toEqual(200);
    if (byPair.status !== 200) {
      throw new Error("Expected findLaunches to return 200");
    }
    expect(byPair.body.pagination.total).toEqual(2);
    expect(
      byPair.body.items
        .map((item) => item.id)
        .sort(),
    ).toEqual([matching.id, missingTag.id].sort());

    const byTagAndPair = await client.findLaunches({
      query: {
        attr: ["env=prod", "nightly"],
        limit: 10,
        offset: 0,
      },
    });
    expect(byTagAndPair.status).toEqual(200);
    if (byTagAndPair.status !== 200) {
      throw new Error("Expected findLaunches to return 200");
    }
    expect(byTagAndPair.body.items.map((item) => item.id)).toEqual([
      matching.id,
    ]);
  });

  test("patch replaces attributes", async () => {
    const launch = await generator.launches.create({
      attributes: [{ key: "env", value: "prod" }],
    });

    const patched = await client.patchLaunch({
      params: { id: launch.id },
      body: {
        attributes: [{ key: "browser", value: "chrome" }],
      },
    });

    expect(patched).toEqual({
      headers: expect.anything(),
      status: 200,
      body: {
        ...launch,
        attributes: [{ key: "browser", value: "chrome" }],
        updatedTimestamp: expect.isCloseToNow(60_000),
        updatedByUserId: userId,
      },
    });
  });
});
