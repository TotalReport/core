import type {
  CreateTestData,
  DeleteTestData,
  FindBehaviorsData,
  FindPackagesData,
  FindTestEntitiesCountsByStatusesData,
  FindTestsData,
  PatchTestData,
  ReadTestData,
} from "@total-report/core-contract/client/types";
import { PAGINATION_DEFAULTS } from "@total-report/core-contract/defaults";
import { TestEntity, TestsDAO } from "../db/tests.js";
import { parseAttrParams } from "../utils/attr.js";
import { normalizeBehavior } from "../utils/behavior.js";
import { toDate, toOptionalDate } from "../utils/dates.js";
import { auditResponse } from "../utils/audit.js";
import { requireUserId, RouteHandler } from "../utils/route-handler.js";
import { MD5 } from "object-hash";

export const createTestRoute: CreateTestRoute = async ({ body, userId }) => {
  const request = {
    ...body,
    startedTimestamp: toDate(body.startedTimestamp),
    finishedTimestamp: toOptionalDate(body.finishedTimestamp ?? undefined),
    testCaseId: body.testCaseId ?? MD5(body.name),
    parametersHash: body.parametersHash ?? MD5(body.parameters ?? null),
    externalParametersHash:
      body.externalParametersHash ?? MD5(body.externalParameters ?? null),
    behavior: normalizeBehavior(body.behavior),
  };

  console.log("Create test request", request);

  const createdTest = await new TestsDAO().create(request, requireUserId(userId));

  console.log("Created test", createdTest);

  return {
    status: 201,
    body: convertToResponseBody(createdTest),
  };
};

export const readTestRoute: ReadTestRoute = async ({ params }) => {
  const { id } = params;
  const entity = await new TestsDAO().findById(id);

  if (entity == undefined) {
    return { status: 404, body: {} };
  }

  return { status: 200, body: convertToResponseBody(entity) };
};

export const findTestsRoute: FindTestsRoute = async ({ query }) => {
  const {
    savedFilterId,
    offset,
    limit,
    uniqueness,
    "name~cnt": titleContains,
    attr: attributeFilter,
    launchAttr: launchAttributeFilter,
    launchId,
    issueId,
    testCaseId,
    parametersHash,
    externalParametersHash,
    entityTypes,
    statusIds
  } = query;
  const { items, pagination } = await new TestsDAO().find(
    {
      savedFilterId,
      uniqueness,
      titleContains,
      launchId,
      issueId,
      testCaseId,
      parametersHash: parametersHash ?? undefined,
      externalParametersHash: externalParametersHash ?? undefined,
      entityTypes,
      statusIds: statusIds?.map(String),
      attr: parseAttrParams(attributeFilter),
      launchAttr: parseAttrParams(launchAttributeFilter),
    },
    {
      limit: limit ?? PAGINATION_DEFAULTS.limit,
      offset: offset ?? PAGINATION_DEFAULTS.offset,
    },
  );

  return {
    status: 200,
    body: {
      pagination: {
        total: pagination.total,
        limit: pagination.limit,
        offset: pagination.offset,
      },
      items: items.map(convertToResponseBody),
    },
  };
};

export const patchTestRoute: PatchTestRoute = async ({ params, body, userId }) => {
  let updatedTest = await new TestsDAO().patch({
    ...body,
    id: params.id,
    startedTimestamp: toOptionalDate(body.startedTimestamp ?? undefined),
    finishedTimestamp: toOptionalDate(body.finishedTimestamp),
  }, requireUserId(userId));

  return {
    status: 200,
    body: convertToResponseBody(updatedTest),
  };
};

export const deleteTestRoute: DeleteTestRoute = async ({ params }) => {
  await new TestsDAO().deleteById(params.id);

  return { status: 204, body: undefined };
};

export const findBehaviorsRoute: FindBehaviorsRoute = async ({
  query,
}) => {
  const {
    uniqueness,
    "name~cnt": titleContains,
    attr: attributeFilter,
    launchAttr: launchAttributeFilter,
    launchId,
    testCaseId,
    parametersHash,
    externalParametersHash,
    entityTypes,
    statusIds,
    behaviorPrefix,
  } = query;

  const result = await new TestsDAO().findBehaviors(
    {
      titleContains,
      launchId,
      testCaseId,
      parametersHash: parametersHash ?? undefined,
      externalParametersHash: externalParametersHash ?? undefined,
      entityTypes,
      statusIds: statusIds?.map(String),
      attr: parseAttrParams(attributeFilter),
      launchAttr: parseAttrParams(launchAttributeFilter),
    },
    behaviorPrefix,
    uniqueness,
  );

  return {
    status: 200,
    body: result,
  };
};

export const findPackagesRoute: FindPackagesRoute = async ({ query }) => {
  const {
    uniqueness,
    "name~cnt": titleContains,
    attr: attributeFilter,
    launchAttr: launchAttributeFilter,
    launchId,
    testCaseId,
    parametersHash,
    externalParametersHash,
    entityTypes,
    statusIds,
    language,
    codeRefPrefix,
  } = query;

  const result = await new TestsDAO().findPackages(
    {
      titleContains,
      launchId,
      testCaseId,
      parametersHash: parametersHash ?? undefined,
      externalParametersHash: externalParametersHash ?? undefined,
      entityTypes,
      statusIds: statusIds?.map(String),
      attr: parseAttrParams(attributeFilter),
      launchAttr: parseAttrParams(launchAttributeFilter),
    },
    language,
    codeRefPrefix,
    uniqueness,
  );

  return {
    status: 200,
    body: result,
  };
};

const convertToResponseBody = (response: TestEntity) => {
  return {
    launchId: response.launchId,
    id: response.id,
    entityType: response.entityType,
    name: response.name,
    startedTimestamp: response.startedTimestamp.toISOString(),
    finishedTimestamp: response.finishedTimestamp?.toISOString() ?? undefined,
    statusId: response.statusId ?? undefined,
    parametersHash: response.parametersHash,
    externalParametersHash: response.externalParametersHash,
    parameters: response.parameters,
    externalParameters: response.externalParameters,
    testCaseId: response.testCaseId,
    attributes: response.attributes,
    behavior: response.behavior,
    language: response.language,
    codeRef: response.codeRef,
    ...auditResponse(response),
  };
};

export const findTestEntitiesCountsByStatusesRoute: FindTestEntitiesStatusesCountsByStatusesRoute =
  async ({ query }) => {
    const distinct = query.distinct === true || query.distinct === "true";
    const searchResults = await new TestsDAO().countsByStatuses({
      launchId: query.launchId,
      entityTypes: query.entityTypes,
      attr: parseAttrParams(query.attr),
      uniqueness: query.uniqueness ?? (distinct ? "overall" : "none"),
    });

    return {
      status: 200,
      body: searchResults.map((item) => {
        return {
          ...item,
        };
      }),
    };
  };

export type FindTestEntitiesStatusesCountsByStatusesRoute =
  RouteHandler<FindTestEntitiesCountsByStatusesData>;

type CreateTestRoute = RouteHandler<CreateTestData>;

type ReadTestRoute = RouteHandler<ReadTestData>;

type FindTestsRoute = RouteHandler<FindTestsData>;

type FindBehaviorsRoute = RouteHandler<FindBehaviorsData>;

type FindPackagesRoute = RouteHandler<FindPackagesData>;

type PatchTestRoute = RouteHandler<PatchTestData>;

type DeleteTestRoute = RouteHandler<DeleteTestData>;
