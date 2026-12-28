import { requireUserId } from "../utils/route-handler.js";
import { auditResponse } from "../utils/audit.js";
import { unlink } from "node:fs/promises";
import type {
  CreateTestAttachmentData,
  DeleteTestAttachmentData,
  FindTestAttachmentsData,
  ReadTestAttachmentContentData,
  ReadTestAttachmentData,
} from "@total-report/core-contract/client/types";
import { PAGINATION_DEFAULTS } from "@total-report/core-contract/defaults";
import { AttachmentStoragesDAO } from "../db/attachment-storages.js";
import {
  TestAttachmentsDAO,
  type TestAttachmentEntity,
} from "../db/test-attachments.js";
import { ValidationError } from "../errors/errors.js";
import { createBlobStore } from "../storage/registry.js";
import type { RouteHandler } from "../utils/route-handler.js";

export const createTestAttachmentRoute: RouteHandler<
  CreateTestAttachmentData
> = async ({ body, file, userId }) => {
  if (file === undefined) {
    throw new ValidationError("Attachment file is required.");
  }

  try {
    const created = await new TestAttachmentsDAO().create({
      id: body.id,
      testId: body.testId,
      name: body.name,
      contentType: file.mimetype || "application/octet-stream",
      sizeBytes: file.size,
      tempFilePath: file.path,
    }, requireUserId(userId));
    return { status: 201, body: toResponse(created) };
  } finally {
    await unlink(file.path).catch(() => undefined);
  }
};

export const readTestAttachmentRoute: RouteHandler<
  ReadTestAttachmentData
> = async ({ params }) => {
  const attachment = await new TestAttachmentsDAO().findById(params.id);
  if (attachment === undefined) {
    return { status: 404, body: {} };
  }
  return { status: 200, body: toResponse(attachment) };
};

export const findTestAttachmentsRoute: RouteHandler<
  FindTestAttachmentsData
> = async ({ query }) => {
  const data = await new TestAttachmentsDAO().find({
    limit: query.limit ?? PAGINATION_DEFAULTS.limit,
    offset: query.offset ?? PAGINATION_DEFAULTS.offset,
    testId: query.testId,
  });

  return {
    status: 200,
    body: {
      items: data.items.map(toResponse),
      pagination: {
        total: data.pagination.total,
        limit: data.pagination.limit,
        offset: data.pagination.offset,
      },
    },
  };
};

export const deleteTestAttachmentRoute: RouteHandler<
  DeleteTestAttachmentData
> = async ({ params }) => {
  const deleted = await new TestAttachmentsDAO().deleteById(params.id);
  if (!deleted) {
    return { status: 404, body: {} };
  }
  return { status: 204, body: undefined };
};

export const readTestAttachmentContentRoute: RouteHandler<
  ReadTestAttachmentContentData
> = async ({ params }) => {
  const attachment = await new TestAttachmentsDAO().findById(params.id);
  if (attachment === undefined) {
    return { status: 404, body: {} };
  }

  const storage = await new AttachmentStoragesDAO().findById(
    attachment.storageId,
  );
  if (storage === undefined) {
    throw new ValidationError(
      `Storage "${attachment.storageId}" for attachment is missing.`,
    );
  }

  const store = createBlobStore(storage.typeId, storage.settings);
  const { stream } = await store.get(attachment.storageKey);

  return {
    status: 200,
    headers: {
      "Content-Type": attachment.contentType,
      "Content-Length": String(attachment.sizeBytes),
      "Content-Disposition": `inline; filename="${sanitizeFilename(attachment.name)}"`,
    },
    stream,
  };
};

const sanitizeFilename = (name: string): string =>
  name.replaceAll(/["\\\r\n]/g, "_");

const toResponse = (attachment: TestAttachmentEntity) => ({
  id: attachment.id,
  testId: attachment.testId,
  launchId: attachment.launchId,
  testCaseId: attachment.testCaseId,
  testStartedTimestamp: attachment.testStartedTimestamp.toISOString(),
  name: attachment.name,
  contentType: attachment.contentType,
  sizeBytes: attachment.sizeBytes,
  storageId: attachment.storageId,
  storageKey: attachment.storageKey,
  ...auditResponse(attachment),
});
