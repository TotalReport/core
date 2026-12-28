import { requireUserId } from "../utils/route-handler.js";
import { auditResponse } from "../utils/audit.js";
import type {
  CreateTestErrorData,
  DeleteTestErrorData,
  FindTestErrorsData,
  ReadTestErrorData,
} from "@total-report/core-contract/client/types";
import { TestErrorsDAO, type TestErrorEntity } from "../db/test-errors.js";
import type { RouteHandler } from "../utils/route-handler.js";

export const createTestErrorRoute: RouteHandler<
  CreateTestErrorData
> = async ({ body, userId }) => {
  const created = await new TestErrorsDAO().create({
    id: body.id,
    testId: body.testId,
    stepId: body.stepId ?? null,
    name: body.name,
    message: body.message,
    createdTimestamp: new Date(body.createdTimestamp),
  }, requireUserId(userId));
  return { status: 201, body: toResponse(created) };
};

export const findTestErrorsRoute: RouteHandler<FindTestErrorsData> = async ({
  query,
}) => {
  const items = await new TestErrorsDAO().find({
    testId: query.testId,
    stepId: query.stepId,
  });
  return { status: 200, body: items.map(toResponse) };
};

export const readTestErrorRoute: RouteHandler<ReadTestErrorData> = async ({
  params,
}) => {
  const error = await new TestErrorsDAO().findById(params.id);
  if (error === undefined) {
    return { status: 404, body: {} };
  }
  return { status: 200, body: toResponse(error) };
};

export const deleteTestErrorRoute: RouteHandler<
  DeleteTestErrorData
> = async ({ params }) => {
  const deleted = await new TestErrorsDAO().deleteById(params.id);
  if (!deleted) {
    return { status: 404, body: {} };
  }
  return { status: 204, body: undefined };
};

const toResponse = (error: TestErrorEntity) => ({
  id: error.id,
  testId: error.testId,
  stepId: error.stepId,
  name: error.name,
  message: error.message,
  ...auditResponse(error),
});
