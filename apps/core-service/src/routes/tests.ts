import type {
  CreateTestData,
  DeleteTestData,
  FindBusinessTreeData,
  FindCodeTreeData,
  FindTestEntitiesCountsByStatusesData,
  FindTestsData,
  PatchTestData,
  ReadTestData,
} from "@total-report/core-contract/client/types";
import { PAGINATION_DEFAULTS } from "@total-report/core-contract/defaults";
import { TestEntity, TestsDAO } from "../db/tests.js";
import { parseAttrParams } from "../utils/attr.js";
import { normalizeBusinessPath } from "../utils/business-path.js";
import { toDate, toOptionalDate } from "../utils/dates.js";
import { RouteHandler } from "../utils/route-handler.js";
import { MD5 } from "object-hash";

export const createTestRoute: CreateTestRoute = async ({ body }) => {
  const request = {
    ...body,
    startedTimestamp: toDate(body.startedTimestamp),
    finishedTimestamp: toOptionalDate(body.finishedTimestamp ?? undefined),
    correlationId: body.correlationId ?? MD5(body.title),
    argumentsHash: body.argumentsHash ?? MD5(body.arguments ?? null),
    externalArgumentsHash:
      body.externalArgumentsHash ?? MD5(body.externalArguments ?? null),
    businessPath: normalizeBusinessPath(body.businessPath),
  };

  console.log("Create test request", request);

  const createdTest = await new TestsDAO().create(request);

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
    offset,
    limit,
    uniqueness,
    "title~cnt": titleContains,
    attr: attributeFilter,
    launchId,
    correlationId,
    argumentsHash,
    externalArgumentsHash,
    entityTypes,
    statusIds
  } = query;
  const { items, pagination } = await new TestsDAO().find(
    {
      uniqueness,
      titleContains,
      launchId,
      correlationId,
      argumentsHash: argumentsHash ?? undefined,
      externalArgumentsHash: externalArgumentsHash ?? undefined,
      entityTypes,
      statusIds: statusIds?.map(String),
      attr: parseAttrParams(attributeFilter),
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

export const patchTestRoute: PatchTestRoute = async ({ params, body }) => {
  let updatedTest = await new TestsDAO().patch({
    ...body,
    id: params.id,
    startedTimestamp: toOptionalDate(body.startedTimestamp ?? undefined),
    finishedTimestamp: toOptionalDate(body.finishedTimestamp),
  });

  return {
    status: 200,
    body: convertToResponseBody(updatedTest),
  };
};

export const deleteTestRoute: DeleteTestRoute = async ({ params }) => {
  await new TestsDAO().deleteById(params.id);

  return { status: 204, body: undefined };
};

export const findBusinessTreeRoute: FindBusinessTreeRoute = async ({
  query,
}) => {
  const {
    uniqueness,
    "title~cnt": titleContains,
    attr: attributeFilter,
    launchId,
    correlationId,
    argumentsHash,
    externalArgumentsHash,
    entityTypes,
    statusIds,
    businessPathPrefix,
  } = query;

  const result = await new TestsDAO().findBusinessTree(
    {
      titleContains,
      launchId,
      correlationId,
      argumentsHash: argumentsHash ?? undefined,
      externalArgumentsHash: externalArgumentsHash ?? undefined,
      entityTypes,
      statusIds: statusIds?.map(String),
      attr: parseAttrParams(attributeFilter),
    },
    businessPathPrefix,
    uniqueness,
  );

  return {
    status: 200,
    body: result,
  };
};

export const findCodeTreeRoute: FindCodeTreeRoute = async ({ query }) => {
  const {
    uniqueness,
    "title~cnt": titleContains,
    attr: attributeFilter,
    launchId,
    correlationId,
    argumentsHash,
    externalArgumentsHash,
    entityTypes,
    statusIds,
    codeLanguage,
    codePathPrefix,
  } = query;

  const result = await new TestsDAO().findCodeTree(
    {
      titleContains,
      launchId,
      correlationId,
      argumentsHash: argumentsHash ?? undefined,
      externalArgumentsHash: externalArgumentsHash ?? undefined,
      entityTypes,
      statusIds: statusIds?.map(String),
      attr: parseAttrParams(attributeFilter),
    },
    codeLanguage,
    codePathPrefix,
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
    title: response.title,
    startedTimestamp: response.startedTimestamp.toISOString(),
    finishedTimestamp: response.finishedTimestamp?.toISOString() ?? undefined,
    statusId: response.statusId ?? undefined,
    argumentsHash: response.argumentsHash,
    externalArgumentsHash: response.externalArgumentsHash,
    arguments: response.arguments,
    externalArguments: response.externalArguments,
    correlationId: response.titleHash,
    attributes: response.attributes,
    businessPath: response.businessPath,
    codeLanguage: response.codeLanguage,
    codePath: response.codePath,
  };
};

export const findTestEntitiesCountsByStatusesRoute: FindTestEntitiesStatusesCountsByStatusesRoute =
  async ({ query }) => {
    const search = {
      launchId: query.launchId,
      distinct: query.distinct === true || query.distinct === "true",
    };

    const searchResults = await new TestsDAO().countsByStatuses(search);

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

type FindBusinessTreeRoute = RouteHandler<FindBusinessTreeData>;

type FindCodeTreeRoute = RouteHandler<FindCodeTreeData>;

type PatchTestRoute = RouteHandler<PatchTestData>;

type DeleteTestRoute = RouteHandler<DeleteTestData>;
