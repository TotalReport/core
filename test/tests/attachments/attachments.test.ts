import { CoreEntititesGenerator } from "@total-report/core-entities-generator/core-entities";
import { newUuidV7 } from "@total-report/core-entities-generator/utils";
import { expect } from "earl";
import { before, describe, test } from "mocha";
import { loginVerifiedTestUser } from "../../tools/auth.js";
import type { VerifiedTestUserSession } from "../../tools/auth.js";

let client: VerifiedTestUserSession["client"];
let generator: CoreEntititesGenerator;

before(async () => {
  ({ client, generator } = await loginVerifiedTestUser());
});

describe("attachments", () => {
  test("lists filesystem storage type and default storage", async () => {
    const types = await client.findAttachmentStorageTypes();
    expect(types.status).toEqual(200);
    if (types.status !== 200) {
      return;
    }
    expect(types.body.items.some((item) => item.id === "filesystem")).toEqual(
      true,
    );

    const storages = await client.findAttachmentStorages();
    expect(storages.status).toEqual(200);
    if (storages.status !== 200) {
      return;
    }
    const defaults = storages.body.items.filter((item) => item.id === "default");
    expect(defaults.length).toEqual(1);
    expect(defaults[0]!.typeId).toEqual("filesystem");
    expect(defaults[0]!.enabled).toEqual(true);
  });

  test("uploads, lists, downloads, and deletes an attachment", async () => {
    const launch = await generator.launches.create();
    const testEntity = await generator.tests.createTest({
      launchId: launch.id,
    });

    const id = newUuidV7();
    const content = "hello-attachment";
    const created = await client.createTestAttachment({
      body: {
        id,
        testId: testEntity.id,
        name: "note.txt",
        file: new File([content], "note.txt", { type: "text/plain" }),
      },
    });
    expect(created.status).toEqual(201);
    if (created.status !== 201) {
      return;
    }
    expect(created.body.id).toEqual(id);
    expect(created.body.testId).toEqual(testEntity.id);
    expect(created.body.launchId).toEqual(launch.id);
    expect(created.body.storageId).toEqual("default");
    expect(created.body.sizeBytes).toEqual(Buffer.byteLength(content));
    expect(/^[0-9a-f]{2}\/[0-9a-f]{32}$/.test(created.body.storageKey)).toEqual(
      true,
    );

    const listed = await client.findTestAttachments({
      query: { testId: testEntity.id },
    });
    expect(listed.status).toEqual(200);
    if (listed.status !== 200) {
      return;
    }
    expect(listed.body.items.map((item) => item.id)).toEqual([id]);

    const contentResponse = await client.readTestAttachmentContent({
      params: { id },
    });
    expect(contentResponse.status).toEqual(200);
    if (contentResponse.status !== 200) {
      return;
    }
    const downloaded =
      contentResponse.body instanceof Blob
        ? await contentResponse.body.text()
        : String(contentResponse.body);
    expect(downloaded).toEqual(content);

    const deleted = await client.deleteTestAttachment({ params: { id } });
    expect(deleted.status).toEqual(204);

    const missing = await client.readTestAttachment({ params: { id } });
    expect(missing.status).toEqual(404);
  });

  test("rejects empty file and keeps disabled storage readable", async () => {
    const launch = await generator.launches.create();
    const testEntity = await generator.tests.createTest({
      launchId: launch.id,
    });

    const emptyId = newUuidV7();
    const empty = await client.createTestAttachment({
      body: {
        id: emptyId,
        testId: testEntity.id,
        name: "empty.txt",
        file: new File([], "empty.txt", { type: "text/plain" }),
      },
    });
    expect(empty.status).toEqual(400);

    const notV7 = await client.createTestAttachment({
      body: {
        id: "550e8400-e29b-41d4-a716-446655440000",
        testId: testEntity.id,
        name: "not-v7.txt",
        file: new File(["x"], "not-v7.txt", { type: "text/plain" }),
      },
    });
    expect(notV7.status).toEqual(400);

    const id = newUuidV7();
    const created = await client.createTestAttachment({
      body: {
        id,
        testId: testEntity.id,
        name: "kept.txt",
        file: new File(["kept"], "kept.txt", { type: "text/plain" }),
      },
    });
    expect(created.status).toEqual(201);
    if (created.status !== 201) {
      return;
    }

    const drained = await client.patchAttachmentStorage({
      params: { id: "default" },
      body: { enabled: false },
    });
    expect(drained.status).toEqual(200);

    const stillReadable = await client.readTestAttachmentContent({
      params: { id },
    });
    expect(stillReadable.status).toEqual(200);

    const blocked = await client.createTestAttachment({
      body: {
        id: newUuidV7(),
        testId: testEntity.id,
        name: "blocked.txt",
        file: new File(["x"], "blocked.txt", { type: "text/plain" }),
      },
    });
    expect(blocked.status).toEqual(400);

    await client.patchAttachmentStorage({
      params: { id: "default" },
      body: { enabled: true },
    });
  });

  test("creates a reserve storage and fails over with skipOnError", async () => {
    const reserveId = `reserve-${Date.now().toString(36)}`;
    const createdStorage = await client.createAttachmentStorage({
      body: {
        id: reserveId,
        typeId: "filesystem",
        settings: { path: "/data/attachments-reserve" },
        maxUploadBytes: 52_428_800,
        enabled: true,
        priority: 200,
        skipOnError: false,
      },
    });
    expect(createdStorage.status).toEqual(201);

    await client.patchAttachmentStorage({
      params: { id: "default" },
      body: {
        // Path under a regular file so mkdir fails → skipOnError failover.
        settings: { path: "/etc/hostname" },
        skipOnError: true,
        priority: 10,
        enabled: true,
      },
    });

    const launch = await generator.launches.create();
    const testEntity = await generator.tests.createTest({
      launchId: launch.id,
    });

    const id = newUuidV7();
    const created = await client.createTestAttachment({
      body: {
        id,
        testId: testEntity.id,
        name: "failover.txt",
        file: new File(["failover"], "failover.txt", { type: "text/plain" }),
      },
    });
    expect(created.status).toEqual(201);
    if (created.status !== 201) {
      return;
    }
    expect(created.body.storageId).toEqual(reserveId);

    await client.patchAttachmentStorage({
      params: { id: "default" },
      body: {
        settings: { path: "/data/attachments" },
        skipOnError: false,
        priority: 100,
        enabled: true,
      },
    });

    await client.deleteTestAttachment({ params: { id } });
    await client.deleteAttachmentStorage({ params: { id: reserveId } });
  });
});
