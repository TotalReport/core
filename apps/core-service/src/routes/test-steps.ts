import { requireUserId } from "../utils/route-handler.js";
import { auditResponse } from "../utils/audit.js";
import type {
  CreateTestStepData,
  DeleteTestStepData,
  FindTestStepsData,
  PatchTestStepData,
  ReadTestStepData,
  ReadTestStepResponses,
} from "@total-report/core-contract/client/types";
import {
  PatchTestStep,
  TestStepEntity,
  TestStepsDAO
} from "../db/test-steps.js";
import { toDate, toOptionalDate } from "../utils/dates.js";
import { RouteHandler, RouteRequest } from "../utils/route-handler.js";

export const createTestStepRoute: CreateTestStepRoute = async ({ body, userId }) => {
  const createdStep = await new TestStepsDAO().create({
    id: body.id,
    testId: body.testId,
    name: body.name,
    startedTimestamp: toDate(body.startedTimestamp),
    finishedTimestamp: toOptionalDate(body.finishedTimestamp ?? undefined),
    isSuccessful: body.isSuccessful,
    process: body.process,
    thread: body.thread,
  }, requireUserId(userId));
  
  return {
    status: 201,
    body: convertToResponseBody(createdStep),
  };
};

export const readTestStepRoute: ReadTestStepRoute = async ({ params }) => {
  const testStep = await new TestStepsDAO().findById(params.id);

  if (testStep == null) {
    return {
      status: 404,
      body: {
        message: "Test step not found.",
      },
    };
  }

  return {
    status: 200,
    body: convertToResponseBody(testStep),
  };
};

export const findTestStepsRoute: FindTestStepsRoute = async ({ query }) => {
  const testSteps = await new TestStepsDAO().findByTestId(query.testId);

  return {
    status: 200,
    body: testSteps.map((step) => convertToResponseBody(step)),
  };
};

export const patchTestStepRoute: PatchTestStepRoute = async (request) => {
  return {
    status: 200,
    body: convertToResponseBody(
      await new TestStepsDAO().patch(patchRequestToPatchArgs(request), requireUserId(request.userId)),
    ),
  };
};

export const deleteTestStepRoute: DeleteTestStepRoute = async ({ params }) => {
  await new TestStepsDAO().deleteById(params.id);

  return {
    status: 204,
    body: undefined,
  };
};

type CreateTestStepRoute = RouteHandler<CreateTestStepData>;

type ReadTestStepRoute = RouteHandler<ReadTestStepData>;

type FindTestStepsRoute = RouteHandler<FindTestStepsData>;

type PatchTestStepRoute = RouteHandler<PatchTestStepData>;

type DeleteTestStepRoute = RouteHandler<DeleteTestStepData>;

type TestStepResponseBody = ReadTestStepResponses[200];

export const convertToResponseBody = (
  testStep: TestStepEntity,
): TestStepResponseBody => {
  return {
    testId: testStep.testId,
    id: testStep.id,
    name: testStep.name,
    startedTimestamp: testStep.startedTimestamp.toISOString(),
    finishedTimestamp: testStep.finishedTimestamp?.toISOString(),
    isSuccessful: testStep.isSuccessful,
    process: testStep.process,
    thread: testStep.thread,
    ...auditResponse(testStep),
  };
};

type PatchTestStepInput = RouteRequest<PatchTestStepData>;

const patchRequestToPatchArgs = (input: PatchTestStepInput): PatchTestStep => {
  return {
    id: input.params.id,
    name: input.body.name,
    startedTimestamp: toOptionalDate(input.body.startedTimestamp ?? undefined),
    finishedTimestamp: toOptionalDate(input.body.finishedTimestamp),
    isSuccessful: input.body.isSuccessful,
    process: input.body.process,
    thread: input.body.thread,
  };
};
