import { CoreEntititesGenerator } from "@total-report/core-entities-generator/core-entities";
import { newUuidV7 } from "@total-report/core-entities-generator/utils";
import { expect } from "earl";
import { describe, test } from "mocha";
import { loginVerifiedTestUser } from "../../tools/auth.js";
import type { VerifiedTestUserSession } from "../../tools/auth.js";
import "../../tools/earl-extensions.js";

describe("launches", () => {
  let client: VerifiedTestUserSession["client"];
  let generator: CoreEntititesGenerator;
  let userId: number;

  before(async () => {
    ({ client, generator, userId } = await loginVerifiedTestUser());
  });

  test("read launch by id", async () => {
    const request = {
      id: newUuidV7(),
      name: "Launch 2",
      createdTimestamp: new Date("2024-07-21T06:52:32Z"),
      startedTimestamp: new Date("2024-07-21T06:52:35Z"),
      finishedTimestamp: new Date("2024-07-21T06:53:21Z"),
    };
    const createLaunchResponse = await client.createLaunch({ body: request });
    expect(createLaunchResponse.status).toEqual(201);
    if (createLaunchResponse.status !== 201) {
      throw new Error("Expected createLaunch to return 201");
    }
    const launchId = createLaunchResponse.body.id;

    const readLaunchById = await client.readLaunch({
      params: { id: launchId },
    });

    expect(readLaunchById).toEqual({
      headers: expect.anything(),
      status: 200,
      body: {
        id: launchId,
        name: request.name,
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

  test("patch launch all fields", async () => {
    const launch = await generator.launches.create({
      name: "Launch 1",
      startedTimestamp: new Date("2024-07-21T06:52:35Z"),
      finishedTimestamp: new Date("2024-07-21T06:53:21Z"),
    });
    const patchRequest = {
      name: "Launch 2",
      createdTimestamp: new Date("2024-08-21T06:47:32Z"),
      startedTimestamp: new Date("2024-08-21T06:51:35Z"),
      finishedTimestamp: new Date("2024-08-21T06:52:21Z"),
    };

    const patchResponse = await client.patchLaunch({
      params: { id: launch.id },
      body: patchRequest,
    });

    expect(patchResponse).toEqual({
      headers: expect.anything(),
      status: 200,
      body: {
        id: launch.id,
        name: patchRequest.name,
        startedTimestamp: patchRequest.startedTimestamp.toISOString(),
        finishedTimestamp: patchRequest.finishedTimestamp.toISOString(),
        attributes: [],
        createdTimestamp: expect.isCloseToNow(60_000),
        createdByUserId: userId,
        updatedTimestamp: expect.isCloseToNow(60_000),
        updatedByUserId: userId,
      },
    });
  });

  test("delete launch", async () => {
    const launch = await generator.launches.create();

    const deleteLaunchResponse = await client.deleteLaunch({
      params: { id: launch.id },
    });

    expect(deleteLaunchResponse).toEqual({
      headers: expect.anything(),
      status: 204,
      body: null,
    });

    const launchByIdAfterDeleteResponse = await client.readLaunch({
      params: { id: launch.id },
    });

    expect(launchByIdAfterDeleteResponse).toEqual({
      headers: expect.anything(),
      status: 404,
      body: {},
    });
  });
});
