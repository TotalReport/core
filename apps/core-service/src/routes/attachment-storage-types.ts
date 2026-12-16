import type {
  FindAttachmentStorageTypesData,
  ReadAttachmentStorageTypeData,
} from "@total-report/core-contract/client/types";
import {
  AttachmentStorageTypesDAO,
  type AttachmentStorageTypeEntity,
} from "../db/attachment-storage-types.js";
import type { RouteHandler } from "../utils/route-handler.js";

export const findAttachmentStorageTypesRoute: RouteHandler<
  FindAttachmentStorageTypesData
> = async () => {
  const items = await new AttachmentStorageTypesDAO().findAll();
  return {
    status: 200,
    body: { items: items.map(toResponse) },
  };
};

export const readAttachmentStorageTypeRoute: RouteHandler<
  ReadAttachmentStorageTypeData
> = async ({ params }) => {
  const item = await new AttachmentStorageTypesDAO().findById(params.id);
  if (item === undefined) {
    return { status: 404, body: {} };
  }
  return { status: 200, body: toResponse(item) };
};

const toResponse = (item: AttachmentStorageTypeEntity) => ({
  id: item.id,
  title: item.title,
  settingsSchema: item.settingsSchema,
  createdTimestamp: item.createdTimestamp.toISOString(),
});
