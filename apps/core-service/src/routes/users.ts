import type {
  FindUsersData,
  ReadUserData,
} from "@total-report/core-contract/client/types";
import { PAGINATION_DEFAULTS } from "@total-report/core-contract/defaults";
import { UsersDAO } from "../db/users.js";
import type { RouteHandler } from "../utils/route-handler.js";
import { toUserResponse } from "./auth.js";

export const findUsersRoute: RouteHandler<FindUsersData> = async ({
  query,
}) => {
  const ids =
    query.id === undefined
      ? undefined
      : (Array.isArray(query.id) ? query.id : [query.id]).map(Number);
  const result = await new UsersDAO().find({
    ids,
    limit: query.limit ?? PAGINATION_DEFAULTS.limit,
    offset: query.offset ?? PAGINATION_DEFAULTS.offset,
  });
  return {
    status: 200,
    body: {
      items: result.items.map(toUserResponse),
      pagination: result.pagination,
    },
  };
};

export const readUserRoute: RouteHandler<ReadUserData> = async ({ params }) => {
  const user = await new UsersDAO().findById(Number(params.id));
  if (user === undefined) {
    return { status: 404, body: {} };
  }
  return { status: 200, body: toUserResponse(user) };
};
