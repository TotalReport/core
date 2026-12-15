import type {
  FindTestStatusGroupsData,
  FindTestStatusesData,
  ReadTestStatusData,
  ReadTestStatusGroupData,
} from "@total-report/core-contract/client/types";
import { TestStatusGroupsDAO } from "../db/test-status-groups.js";
import { TestStatusesDAO } from "../db/test-statuses.js";
import type { RouteHandler } from "../utils/route-handler.js";

export const findTestStatusGroupsRoute: RouteHandler<
  FindTestStatusGroupsData
> = async () => {
  const searchResults = await new TestStatusGroupsDAO().find();

  return {
    status: 200,
    body: {
      items: searchResults.map((item) => {
        return {
          id: item.id,
          title: item.title,
          createdTimestamp: item.createdTimestamp.toISOString(),
          color: item.color,
        };
      }),
    },
  };
};

export const findTestStatusesRoute: RouteHandler<FindTestStatusesData> =
  async () => {
    const searchResults = await new TestStatusesDAO().find();

    return {
      status: 200,
      body: {
        items: searchResults.map((item) => {
          return {
            id: item.id,
            title: item.title,
            createdTimestamp: item.createdTimestamp.toISOString(),
            groupId: item.groupId,
            color: item.color,
          };
        }),
      },
    };
  };

export const readTestStatusGroupRoute: RouteHandler<
  ReadTestStatusGroupData
> = async ({ params }) => {
  const statusGroup = await new TestStatusGroupsDAO().findById(params.id);
  if (statusGroup === undefined) {
    return {
      status: 404,
      body: {},
    };
  }
  return {
    status: 200,
    body: {
      id: statusGroup.id,
      title: statusGroup.title,
      createdTimestamp: statusGroup.createdTimestamp.toISOString(),
      color: statusGroup.color,
    },
  };
};

export const readTestStatusRoute: RouteHandler<ReadTestStatusData> = async ({
  params,
}) => {
  const status = await new TestStatusesDAO().findById(params.id);
  if (status === undefined) {
    return {
      status: 404,
      body: {},
    };
  }
  return {
    status: 200,
    body: {
      id: status.id,
      title: status.title,
      createdTimestamp: status.createdTimestamp.toISOString(),
      groupId: status.groupId,
      color: status.color,
    },
  };
};
