import { requireUserId } from "../utils/route-handler.js";
import { auditResponse } from "../utils/audit.js";
import type {
  CreateArtifactTypeData,
  DeleteArtifactTypeData,
  FindArtifactTypesData,
  PatchArtifactTypeData,
  ReadArtifactTypeData,
} from "@total-report/core-contract/client/types";
import {
  ArtifactTypesDAO,
  type ArtifactTypeRecord,
} from "../db/artifact-types.js";
import { ValidationError } from "../errors/errors.js";
import type { RouteHandler } from "../utils/route-handler.js";

export const findArtifactTypesRoute: RouteHandler<
  FindArtifactTypesData
> = async () => {
  const items = await new ArtifactTypesDAO().find();
  return {
    status: 200,
    body: { items: items.map(toResponse) },
  };
};

export const readArtifactTypeRoute: RouteHandler<
  ReadArtifactTypeData
> = async ({ params }) => {
  const artifactType = await new ArtifactTypesDAO().findById(params.id);
  if (artifactType === undefined) {
    return { status: 404, body: {} };
  }
  return { status: 200, body: toResponse(artifactType) };
};

export const createArtifactTypeRoute: RouteHandler<
  CreateArtifactTypeData
> = async ({ body, userId }) => {
  const dao = new ArtifactTypesDAO();
  if ((await dao.findById(body.id)) !== undefined) {
    throw new ValidationError(`Artifact type "${body.id}" already exists.`);
  }
  const created = await dao.create({
    id: body.id,
    title: body.title,
    schema: body.schema as Record<string, unknown>,
  }, requireUserId(userId));
  return { status: 201, body: toResponse(created) };
};

export const patchArtifactTypeRoute: RouteHandler<
  PatchArtifactTypeData
> = async ({ params, body, userId }) => {
  const updated = await new ArtifactTypesDAO().updateTitle(
    params.id,
    body.title,
    requireUserId(userId),
  );
  if (updated === undefined) {
    return { status: 404, body: {} };
  }
  return { status: 200, body: toResponse(updated) };
};

export const deleteArtifactTypeRoute: RouteHandler<
  DeleteArtifactTypeData
> = async ({ params }) => {
  const dao = new ArtifactTypesDAO();
  const artifactType = await dao.findById(params.id);
  if (artifactType === undefined) {
    return { status: 404, body: {} };
  }
  if ((await dao.countArtifacts(params.id)) > 0) {
    throw new ValidationError("Artifact type is still used by artifacts.");
  }
  await dao.deleteById(params.id);
  return { status: 204, body: undefined };
};

const toResponse = (artifactType: ArtifactTypeRecord) => ({
  id: artifactType.id,
  title: artifactType.title,
  schema: artifactType.schema,
  ...auditResponse(artifactType),
});
