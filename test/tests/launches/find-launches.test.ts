import { CoreEntititesGenerator } from "@total-report/core-entities-generator/core-entities";
import { expect } from "earl";
import { describe, test } from "mocha";
import { loginVerifiedTestUser } from "../../tools/auth.js";
import type { VerifiedTestUserSession } from "../../tools/auth.js";
import "../../tools/earl-extensions.js";

describe("find launches", () => {
  let client: VerifiedTestUserSession["client"];
  let generator: CoreEntititesGenerator;

  before(async () => {
    ({ client, generator } = await loginVerifiedTestUser());
  });

  beforeEach(async () => {
    await generator.launches.deleteAll();
  });

  test("by name contains", async () => {
    const request1 = {
      name: "Launch Alpha",
    };
    const request2 = {
      name: "Launch Beta",
    };
    const request3 = {
      name: "Launch Gamma",
    };
    const request4 = {
      name: "Test Delta",
    };
    const launch1 = await generator.launches.create(request1);
    const launch2 = await generator.launches.create(request2);
    const launch3 = await generator.launches.create(request3);
    const launch4 = await generator.launches.create(request4);

    const limit = 10;
    const offset = 0;

    const response = await client.findLaunches({
      query: {
        "name~cnt": "Launch",
        limit,
        offset,
      },
    });

    expect(response).toEqual({
      headers: expect.anything(),
      status: 200,
      body: {
        pagination: {
          total: 3,
          limit,
          offset,
        },
        items: [launch3, launch2, launch1],
      },
    });

    const response2 = await client.findLaunches({
      query: {
        "name~cnt": "Beta",
        limit,
        offset,
      },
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
        items: [launch2],
      },
    });
  });
});
