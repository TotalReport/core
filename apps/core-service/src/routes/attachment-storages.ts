import type {
  CreateAttachmentStorageData,
  DeleteAttachmentStorageData,
  FindAttachmentStoragesData,
  PatchAttachmentStorageData,
  ReadAttachmentStorageData,
} from "@total-report/core-contract/client/types";
import {
  AttachmentStoragesDAO,
  type AttachmentStorageEntity,
} from "../db/attachment-storages.js";
import type { RouteHandler } from "../utils/route-handler.js";

export const findAttachmentStoragesRoute: RouteHandler<
  FindAttachmentStoragesData
> = async () => {
  const items = await new AttachmentStoragesDAO().findAll();
  return { status: 200, body: { items: items.map(toResponse) } };
};

export const readAttachmentStorageRoute: RouteHandler<
  ReadAttachmentStorageData
> = async ({ params }) => {
  const item = await new AttachmentStoragesDAO().findById(params.id);
  if (item === undefined) {
    return { status: 404, body: {} };
  }
  return { status: 200, body: toResponse(item) };
};

export const createAttachmentStorageRoute: RouteHandler<
  CreateAttachmentStorageData
> = async ({ body }) => {
  const created = await new AttachmentStoragesDAO().create({
    id: body.id,
    typeId: body.typeId,
    settings: body.settings as Record<string, unknown>,
    maxUploadBytes: body.maxUploadBytes,
    enabled: body.enabled,
    priority: body.priority,
    skipOnError: body.skipOnError,
  });
  return { status: 201, body: toResponse(created) };
};

export const patchAttachmentStorageRoute: RouteHandler<
  PatchAttachmentStorageData
> = async ({ params, body }) => {
  const updated = await new AttachmentStoragesDAO().update(params.id, {
    settings:
      body.settings === undefined
        ? undefined
        : (body.settings as Record<string, unknown>),
    maxUploadBytes: body.maxUploadBytes,
    enabled: body.enabled,
    priority: body.priority,
    skipOnError: body.skipOnError,
  });
  if (updated === undefined) {
    return { status: 404, body: {} };
  }
  return { status: 200, body: toResponse(updated) };
};

export const deleteAttachmentStorageRoute: RouteHandler<
  DeleteAttachmentStorageData
> = async ({ params }) => {
  const deleted = await new AttachmentStoragesDAO().deleteById(params.id);
  if (!deleted) {
    return { status: 404, body: {} };
  }
  return { status: 204, body: undefined };
};

const toResponse = (item: AttachmentStorageEntity) => ({
  id: item.id,
  typeId: item.typeId,
  settings: item.settings,
  maxUploadBytes: item.maxUploadBytes,
  enabled: item.enabled,
  priority: item.priority,
  skipOnError: item.skipOnError,
  updatedTimestamp: item.updatedTimestamp.toISOString(),
});
