import { newUuidV7 } from "@total-report/core-entities-generator/utils";
import { expect } from "earl";
import { describe, test } from "mocha";
import { loginVerifiedTestUser } from "../../tools/auth.js";
import type { VerifiedTestUserSession } from "../../tools/auth.js";
import "../../tools/earl-extensions.js";

describe("create launches", () => {
  let client: VerifiedTestUserSession["client"];
  let userId: number;

  before(async () => {
    ({ client, userId } = await loginVerifiedTestUser());
  });

  test("with minimum fields", async () => {
    const request = {
      id: newUuidV7(),
      name: "New launch",
      startedTimestamp: new Date("2024-07-21T06:52:35Z"),
    };

    const response = await client.createLaunch({ body: request });

    expect(response).toEqual({
      headers: expect.anything(),
      status: 201,
      body: {
        id: request.id,
        name: request.name,
        startedTimestamp: request.startedTimestamp.toISOString(),
        attributes: [],
        createdTimestamp: expect.isCloseToNow(60_000),
        createdByUserId: userId,
        updatedTimestamp: expect.isCloseToNow(60_000),
        updatedByUserId: userId,
      },
    });
  });

  test("with maximum fields", async () => {
    const request = {
      id: newUuidV7(),
      name: "Launch 2",
      arguments: "--tests LaunchesTests",
      createdTimestamp: new Date("2024-07-21T06:52:32Z"),
      startedTimestamp: new Date("2024-07-21T06:52:35Z"),
      finishedTimestamp: new Date("2024-07-21T06:53:21Z"),
    };

    const response = await client.createLaunch({ body: request });

    expect(response).toEqual({
      headers: expect.anything(),
      status: 201,
      body: {
        id: request.id,
        name: request.name,
        arguments: request.arguments,
        startedTimestamp: request.startedTimestamp.toISOString(),
        finishedTimestamp: request.finishedTimestamp.toISOString(),
        attributes: [],
        createdTimestamp: expect.isCloseToNow(60_000),
        createdByUserId: userId,
        updatedTimestamp: expect.isCloseToNow(60_000),
        updatedByUserId: userId,
      },
    });
  });

  test("rejects an ID that is not UUIDv7", async () => {
    const response = await client.createLaunch({
      body: {
        id: "550e8400-e29b-41d4-a716-446655440000",
        name: "Launch",
        startedTimestamp: new Date("2024-07-21T06:52:35Z"),
      },
    });

    expect(response.status).toEqual(400);
  });
});
