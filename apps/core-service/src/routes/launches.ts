import type {
  CreateLaunchData,
  DeleteLaunchData,
  FindLaunchesCountData,
  FindLaunchesData,
  PatchLaunchData,
  ReadLaunchData,
} from "@total-report/core-contract/client/types";
import { PAGINATION_DEFAULTS } from "@total-report/core-contract/defaults";
import { LaunchesDAO } from "../db/launches.js";
import { parseAttrParams } from "../utils/attr.js";
import { toDate, toOptionalDate } from "../utils/dates.js";
import { RouteHandler } from "../utils/route-handler.js";

export const createLaunchRoute: CreateLaunchRoute = async ({ body }) => {
  const launch = await new LaunchesDAO().create({
    ...body,
    startedTimestamp: toDate(body.startedTimestamp),
    finishedTimestamp: toOptionalDate(body.finishedTimestamp ?? undefined),
  });
  return {
    status: 201,
    body: {
      ...launch,
      startedTimestamp: launch.startedTimestamp.toISOString(),
      finishedTimestamp: launch.finishedTimestamp?.toISOString(),
    },
  };
};

export const readLaunchRoute: ReadLaunchRoute = async ({ params }) => {
  const launch = await new LaunchesDAO().findById(params.id);
  if (launch === undefined) {
    return {
      status: 404,
      body: {},
    };
  }
  return {
    status: 200,
    body: {
      ...launch,
      startedTimestamp: launch.startedTimestamp.toISOString(),
      finishedTimestamp: launch.finishedTimestamp?.toISOString(),
    },
  };
};

export const findLaunchesRoute: FindLaunchRoute = async ({ query }) => {
  const data = await new LaunchesDAO().find({
    limit: query.limit ?? PAGINATION_DEFAULTS.limit,
    offset: query.offset ?? PAGINATION_DEFAULTS.offset,
    titleContains: query["title~cnt"],
    attr: parseAttrParams(query.attr),
  });

  return {
    status: 200,
    body: {
      items: data.items.map((item) => ({
        ...item,
        startedTimestamp: item.startedTimestamp.toISOString(),
        finishedTimestamp: item.finishedTimestamp?.toISOString(),
      })),
      pagination: {
        total: data.pagination.total,
        limit: data.pagination.limit,
        offset: data.pagination.offset,
      },
    },
  };
};

export const findLaunchesCountRoute: FindLaunchesCountRoute = async ({
  query,
}) => {
  const data = await new LaunchesDAO().findCount({});

  return {
    status: 200,
    body: { count: data },
  };
};

export const patchLaunchRoute: PatchLaunchRoute = async ({ params, body }) => {
  let result = await new LaunchesDAO().patch({
    ...body,
    id: params.id,
    startedTimestamp: toOptionalDate(body.startedTimestamp ?? undefined),
    finishedTimestamp: toOptionalDate(body.finishedTimestamp),
  });

  if (result === undefined) {
    return {
      status: 404,
      body: {},
    };
  }

  return {
    status: 200,
    body: {
      ...result,
      startedTimestamp: result.startedTimestamp.toISOString(),
      finishedTimestamp: result.finishedTimestamp?.toISOString(),
    },
  };
};

export const deleteLaunchRoute: DeleteLaunchRoute = async ({ params }) => {
  await new LaunchesDAO().deleteById(params.id);
  return {
    status: 204,
    body: undefined,
  };
};

type CreateLaunchRoute = RouteHandler<CreateLaunchData>;
type ReadLaunchRoute = RouteHandler<ReadLaunchData>;
type FindLaunchRoute = RouteHandler<FindLaunchesData>;
type FindLaunchesCountRoute = RouteHandler<FindLaunchesCountData>;
type DeleteLaunchRoute = RouteHandler<DeleteLaunchData>;
type PatchLaunchRoute = RouteHandler<PatchLaunchData>;
