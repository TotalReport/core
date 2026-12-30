import type {
  CreateSavedFilterData,
  DeleteSavedFilterData,
  FindSavedFiltersData,
  PatchSavedFilterData,
  ReadSavedFilterData,
  SavedFilter,
} from "@total-report/core-contract/client/types";
import {
  SavedFiltersDAO,
  type SavedFilterActor,
  type SavedFilterRecord,
  type SavedFilterSummaryRecord,
} from "../db/saved-filters.js";
import { auditResponse } from "../utils/audit.js";
import { newUuidV7 } from "../utils/uuid-v7.js";
import {
  requireUserId,
  type RouteHandler,
  type RouteRequest,
} from "../utils/route-handler.js";
import { validateSavedFilterCriteria } from "../validations/saved-filters.js";

const toSummary = (row: SavedFilterSummaryRecord) => ({
  id: row.id,
  type: row.type,
  name: row.name,
  widgetId: row.widgetId,
  ...auditResponse(row),
});

const convertToResponseBody = (row: SavedFilterRecord): SavedFilter =>
  ({
    ...toSummary(row),
    filter: row.filter,
  }) as SavedFilter;

const actorOf = (
  request: Pick<RouteRequest, "userId" | "userType" | "calculation">,
): SavedFilterActor => {
  const userId = requireUserId(request.userId);
  if (request.userType === undefined) {
    throw new Error("Authenticated user type is required.");
  }
  if (request.userType === "plugin") {
    return { userId, userType: "plugin", calculation: request.calculation };
  }
  return { userId, userType: request.userType };
};

export const findSavedFiltersRoute: RouteHandler<
  FindSavedFiltersData
> = async ({ query }) => {
  const limit = query.limit ?? 20;
  const offset = query.offset ?? 0;
  const { items, total } = await new SavedFiltersDAO().find({
    type: query.type,
    widgetId: query.widgetId,
    limit,
    offset,
  });
  return {
    status: 200,
    body: {
      pagination: { total, limit, offset },
      items: items.map(toSummary),
    },
  };
};

export const readSavedFilterRoute: RouteHandler<ReadSavedFilterData> = async ({
  params,
}) => {
  const row = await new SavedFiltersDAO().findById(params.id);
  if (row === undefined) {
    return { status: 404, body: {} };
  }
  return { status: 200, body: convertToResponseBody(row) };
};

export const createSavedFilterRoute: RouteHandler<CreateSavedFilterData> =
  async (request) => {
    const { body } = request;
    const type = body.type ?? "tests";
    const filter = validateSavedFilterCriteria(type, body.filter);
    const row = await new SavedFiltersDAO().create(
      {
        id: body.id ?? newUuidV7(),
        name: body.name,
        type,
        filter,
      },
      actorOf(request),
    );
    return { status: 201, body: convertToResponseBody(row) };
  };

export const patchSavedFilterRoute: RouteHandler<PatchSavedFilterData> = async (
  request,
) => {
  const { params, body } = request;
  const dao = new SavedFiltersDAO();
  const actor = actorOf(request);
  if (body.filter !== undefined) {
    const existing = await dao.findById(params.id);
    if (existing === undefined) {
      return { status: 404, body: {} };
    }
    validateSavedFilterCriteria(existing.type, body.filter);
  }
  const row = await dao.update(params.id, body, actor);
  if (row === undefined) {
    return { status: 404, body: {} };
  }
  return { status: 200, body: convertToResponseBody(row) };
};

export const deleteSavedFilterRoute: RouteHandler<DeleteSavedFilterData> =
  async (request) => {
    const deleted = await new SavedFiltersDAO().delete(
      request.params.id,
      actorOf(request),
    );
    if (!deleted) {
      return { status: 404, body: {} };
    }
    return { status: 204, body: undefined };
  };
