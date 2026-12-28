import { requireUserId } from "../utils/route-handler.js";
import { auditResponse } from "../utils/audit.js";
import type {
  CreateTestArtifactData,
  DeleteTestArtifactData,
  FindTestArtifactsData,
  ReadTestArtifactData,
} from "@total-report/core-contract/client/types";
import { PAGINATION_DEFAULTS } from "@total-report/core-contract/defaults";
import {
  TestArtifactsDAO,
  type TestArtifactEntity,
} from "../db/test-artifacts.js";
import { parseAttrParams } from "../utils/attr.js";
import type { RouteHandler } from "../utils/route-handler.js";

export const createTestArtifactRoute: RouteHandler<
  CreateTestArtifactData
> = async ({ body, userId }) => {
  const created = await new TestArtifactsDAO().create({
    id: body.id,
    testId: body.testId,
    typeId: body.typeId,
    name: body.name,
    payload: body.payload as Record<string, unknown>,
    attributes: body.attributes,
  }, requireUserId(userId));
  return { status: 201, body: toResponse(created) };
};

export const readTestArtifactRoute: RouteHandler<
  ReadTestArtifactData
> = async ({ params }) => {
  const artifact = await new TestArtifactsDAO().findById(params.id);
  if (artifact === undefined) {
    return { status: 404, body: {} };
  }
  return { status: 200, body: toResponse(artifact) };
};

export const findTestArtifactsRoute: RouteHandler<
  FindTestArtifactsData
> = async ({ query }) => {
  const data = await new TestArtifactsDAO().find({
    limit: query.limit ?? PAGINATION_DEFAULTS.limit,
    offset: query.offset ?? PAGINATION_DEFAULTS.offset,
    typeId: query.typeId,
    testId: query.testId,
    attr: parseAttrParams(query.attr),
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

export const deleteTestArtifactRoute: RouteHandler<
  DeleteTestArtifactData
> = async ({ params }) => {
  const deleted = await new TestArtifactsDAO().deleteById(params.id);
  if (!deleted) {
    return { status: 404, body: {} };
  }
  return { status: 204, body: undefined };
};

const toResponse = (artifact: TestArtifactEntity) => ({
  id: artifact.id,
  testId: artifact.testId,
  launchId: artifact.launchId,
  testCaseId: artifact.testCaseId,
  testStartedTimestamp: artifact.testStartedTimestamp.toISOString(),
  typeId: artifact.typeId,
  name: artifact.name,
  payload: artifact.payload,
  attributes: artifact.attributes,
  ...auditResponse(artifact),
});
