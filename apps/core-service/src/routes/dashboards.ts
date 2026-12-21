import type {
  CreateDashboardData,
  CreateDashboardWidgetData,
  DeleteDashboardData,
  DeleteDashboardWidgetData,
  FindDashboardsData,
  MoveDashboardWidgetData,
  PatchDashboardData,
  PatchDashboardWidgetData,
  ReadDashboardData,
  ReadDashboardWidgetData,
  RecalculateDashboardData,
  RecalculateDashboardWidgetData,
  UpdateDashboardLayoutData,
} from "@total-report/core-contract/client/types";
import {
  computeMovePriority,
  nextAppendPriority,
  rebalancePriorities,
} from "../dashboards/widget-rank.js";
import { DashboardWidgetTypesDAO } from "../db/dashboard-widget-types.js";
import {
  DashboardWidgetsDAO,
  type DashboardWidgetEntity,
} from "../db/dashboard-widgets.js";
import { DashboardsDAO, type DashboardEntity } from "../db/dashboards.js";
import { ConflictError, ValidationError } from "../errors/errors.js";
import type { RouteHandler } from "../utils/route-handler.js";
import { validateDashboardWidgetConfig } from "../validations/dashboard-widget-config.js";

const enqueueDashboardRecalculation = async (
  dashboardId: string,
): Promise<void> => {
  const widgets = await new DashboardWidgetsDAO().findByDashboardId(
    dashboardId,
  );
  const ids = widgets
    .filter((widget) => !widget.disabled)
    .map((widget) => widget.id);
  if (ids.length === 0) {
    return;
  }
  await new DashboardWidgetsDAO().markPending(ids);
};

const enqueueSingleWidgetRecalculation = async (
  widgetId: string,
): Promise<void> => {
  await new DashboardWidgetsDAO().markPending([widgetId]);
};

const assertWidgetTypeAvailable = async (typeId: string): Promise<void> => {
  if (!(await new DashboardWidgetTypesDAO().isAvailable(typeId))) {
    throw new ConflictError(
      `Widget type "${typeId}" is not available: its plugin is not installed or is being uninstalled.`,
    );
  }
};

export const findDashboardsRoute: RouteHandler<FindDashboardsData> = async ({
  query,
}) => {
  const result = await new DashboardsDAO().find({
    titleContains: query["title~cnt"],
    limit: query.limit ?? 10,
    offset: query.offset ?? 0,
  });
  return {
    status: 200,
    body: {
      items: result.items.map(toDashboardResponse),
      pagination: result.pagination,
    },
  };
};

export const createDashboardRoute: RouteHandler<CreateDashboardData> = async ({
  body,
}) => {
  const created = await new DashboardsDAO().create({
    id: body.id,
    title: body.title,
    variables: (body.variables as Record<string, unknown> | undefined) ?? {},
  });
  return { status: 201, body: toDashboardResponse(created) };
};

export const readDashboardRoute: RouteHandler<ReadDashboardData> = async ({
  params,
}) => {
  const detail = await loadDashboardDetail(params.id);
  if (detail === undefined) {
    return { status: 404, body: {} };
  }
  return { status: 200, body: detail };
};

export const patchDashboardRoute: RouteHandler<PatchDashboardData> = async ({
  params,
  body,
}) => {
  const existing = await new DashboardsDAO().findById(params.id);
  if (existing === undefined) {
    return { status: 404, body: {} };
  }

  const nextVariables =
    body.variables !== undefined
      ? (body.variables as Record<string, unknown>)
      : undefined;
  const variablesChanged =
    nextVariables !== undefined &&
    !jsonEqual(existing.variables, nextVariables);

  const updated = await new DashboardsDAO().update(params.id, {
    title: body.title,
    variables: nextVariables,
  });
  if (updated === undefined) {
    return { status: 404, body: {} };
  }

  if (variablesChanged) {
    await enqueueDashboardRecalculation(params.id);
  }

  return { status: 200, body: toDashboardResponse(updated) };
};

export const deleteDashboardRoute: RouteHandler<DeleteDashboardData> = async ({
  params,
}) => {
  const deleted = await new DashboardsDAO().deleteById(params.id);
  if (!deleted) {
    return { status: 404, body: {} };
  }
  return { status: 204, body: undefined };
};

export const updateDashboardLayoutRoute: RouteHandler<
  UpdateDashboardLayoutData
> = async ({ params, body }) => {
  const dashboard = await new DashboardsDAO().findById(params.id);
  if (dashboard === undefined) {
    return { status: 404, body: {} };
  }

  const existing = await new DashboardWidgetsDAO().findByDashboardId(
    params.id,
  );
  const existingIds = new Set(existing.map((widget) => widget.id));
  for (const item of body.items) {
    if (!existingIds.has(item.widgetId)) {
      throw new ValidationError(
        `Widget "${item.widgetId}" does not belong to this dashboard.`,
      );
    }
  }

  await new DashboardWidgetsDAO().updateLayout(
    params.id,
    body.items.map((item) => ({
      widgetId: item.widgetId,
      layoutW: item.layoutW,
      layoutH: item.layoutH,
    })),
  );
  await new DashboardsDAO().touchUpdatedTimestamp(params.id);

  const detail = await loadDashboardDetail(params.id);
  return { status: 200, body: detail! };
};

export const recalculateDashboardRoute: RouteHandler<
  RecalculateDashboardData
> = async ({ params }) => {
  const dashboard = await new DashboardsDAO().findById(params.id);
  if (dashboard === undefined) {
    return { status: 404, body: {} };
  }
  await enqueueDashboardRecalculation(params.id);
  const detail = await loadDashboardDetail(params.id);
  return { status: 202, body: detail! };
};

export const createDashboardWidgetRoute: RouteHandler<
  CreateDashboardWidgetData
> = async ({ params, body }) => {
  const dashboard = await new DashboardsDAO().findById(params.dashboardId);
  if (dashboard === undefined) {
    return { status: 404, body: {} };
  }

  const widgetType = await new DashboardWidgetTypesDAO().findById(body.typeId);
  if (widgetType === undefined) {
    throw new ValidationError(`Unknown widget type "${body.typeId}".`);
  }
  await assertWidgetTypeAvailable(body.typeId);

  validateDashboardWidgetConfig(widgetType.configSchema, body.config);

  const existing = await new DashboardWidgetsDAO().findByDashboardId(
    params.dashboardId,
  );
  const priority = nextAppendPriority(
    existing.map((widget) => ({ id: widget.id, priority: widget.priority })),
  );

  const disabled = body.disabled ?? false;
  const created = await new DashboardWidgetsDAO().create({
    id: body.id,
    dashboardId: params.dashboardId,
    typeId: body.typeId,
    title: body.title,
    config: body.config as Record<string, unknown>,
    priority,
    layoutW: body.layoutW ?? 6,
    layoutH: body.layoutH ?? 2,
    disabled,
  });
  await new DashboardsDAO().touchUpdatedTimestamp(params.dashboardId);

  if (!disabled) {
    await enqueueSingleWidgetRecalculation(created.id);
    const updated = await new DashboardWidgetsDAO().findById(
      params.dashboardId,
      created.id,
    );
    return { status: 201, body: toWidgetResponse(updated ?? created) };
  }

  return { status: 201, body: toWidgetResponse(created) };
};

export const readDashboardWidgetRoute: RouteHandler<
  ReadDashboardWidgetData
> = async ({ params }) => {
  const widget = await new DashboardWidgetsDAO().findById(
    params.dashboardId,
    params.widgetId,
  );
  if (widget === undefined) {
    return { status: 404, body: {} };
  }
  return { status: 200, body: toWidgetResponse(widget) };
};

export const patchDashboardWidgetRoute: RouteHandler<
  PatchDashboardWidgetData
> = async ({ params, body }) => {
  const existing = await new DashboardWidgetsDAO().findById(
    params.dashboardId,
    params.widgetId,
  );
  if (existing === undefined) {
    return { status: 404, body: {} };
  }

  const nextConfig =
    body.config !== undefined
      ? (body.config as Record<string, unknown>)
      : undefined;
  if (nextConfig !== undefined) {
    const widgetType = await new DashboardWidgetTypesDAO().findById(
      existing.typeId,
    );
    if (widgetType === undefined) {
      throw new ValidationError(`Unknown widget type "${existing.typeId}".`);
    }
    validateDashboardWidgetConfig(widgetType.configSchema, nextConfig);
  }

  const configChanged =
    nextConfig !== undefined && !jsonEqual(existing.config, nextConfig);

  const updated = await new DashboardWidgetsDAO().update(
    params.dashboardId,
    params.widgetId,
    {
      title: body.title,
      config: nextConfig,
      layoutW: body.layoutW,
      layoutH: body.layoutH,
      disabled: body.disabled,
    },
  );
  if (updated === undefined) {
    return { status: 404, body: {} };
  }
  await new DashboardsDAO().touchUpdatedTimestamp(params.dashboardId);

  if (configChanged && !updated.disabled) {
    await enqueueSingleWidgetRecalculation(params.widgetId);
    const pending = await new DashboardWidgetsDAO().findById(
      params.dashboardId,
      params.widgetId,
    );
    return { status: 200, body: toWidgetResponse(pending ?? updated) };
  }

  return { status: 200, body: toWidgetResponse(updated) };
};

export const deleteDashboardWidgetRoute: RouteHandler<
  DeleteDashboardWidgetData
> = async ({ params }) => {
  const deleted = await new DashboardWidgetsDAO().deleteById(
    params.dashboardId,
    params.widgetId,
  );
  if (!deleted) {
    return { status: 404, body: {} };
  }
  await new DashboardsDAO().touchUpdatedTimestamp(params.dashboardId);
  return { status: 204, body: undefined };
};

export const moveDashboardWidgetRoute: RouteHandler<
  MoveDashboardWidgetData
> = async ({ params, body }) => {
  const widgetsDao = new DashboardWidgetsDAO();
  const existing = await widgetsDao.findByDashboardId(params.dashboardId);
  const moving = existing.find((widget) => widget.id === params.widgetId);
  if (moving === undefined) {
    return { status: 404, body: {} };
  }

  const ranked = existing.map((widget) => ({
    id: widget.id,
    priority: widget.priority,
  }));
  const result = computeMovePriority({
    items: ranked,
    movingId: params.widgetId,
    relativeToId: body.relativeToWidgetId,
    placement: body.placement,
  });

  if (!result.ok) {
    if (result.reason === "same_widget") {
      throw new ValidationError("Cannot move a widget relative to itself.");
    }
    throw new ValidationError(
      `Widget "${body.relativeToWidgetId}" does not belong to this dashboard.`,
    );
  }

  if ("needsRebalance" in result && result.needsRebalance) {
    await widgetsDao.setPriorities(
      params.dashboardId,
      rebalancePriorities(result.orderedIds),
    );
  } else if ("priority" in result) {
    await widgetsDao.update(params.dashboardId, params.widgetId, {
      priority: result.priority,
    });
  }

  await new DashboardsDAO().touchUpdatedTimestamp(params.dashboardId);
  const detail = await loadDashboardDetail(params.dashboardId);
  return { status: 200, body: detail! };
};

export const recalculateDashboardWidgetRoute: RouteHandler<
  RecalculateDashboardWidgetData
> = async ({ params }) => {
  const widget = await new DashboardWidgetsDAO().findById(
    params.dashboardId,
    params.widgetId,
  );
  if (widget === undefined) {
    return { status: 404, body: {} };
  }
  await assertWidgetTypeAvailable(widget.typeId);
  await enqueueSingleWidgetRecalculation(params.widgetId);
  const updated = await new DashboardWidgetsDAO().findById(
    params.dashboardId,
    params.widgetId,
  );
  return { status: 202, body: toWidgetResponse(updated!) };
};

const loadDashboardDetail = async (id: string) => {
  const dashboard = await new DashboardsDAO().findById(id);
  if (dashboard === undefined) {
    return undefined;
  }
  const widgets = await new DashboardWidgetsDAO().findByDashboardId(id);
  return {
    ...toDashboardResponse(dashboard),
    widgets: widgets.map(toWidgetResponse),
  };
};

const toDashboardResponse = (dashboard: DashboardEntity) => ({
  id: dashboard.id,
  title: dashboard.title,
  variables: dashboard.variables,
  createdTimestamp: dashboard.createdTimestamp.toISOString(),
  updatedTimestamp: dashboard.updatedTimestamp.toISOString(),
});

export const toWidgetResponse = (widget: DashboardWidgetEntity) => ({
  id: widget.id,
  dashboardId: widget.dashboardId,
  typeId: widget.typeId,
  title: widget.title,
  config: widget.config,
  priority: widget.priority,
  layoutW: widget.layoutW,
  layoutH: widget.layoutH,
  disabled: widget.disabled,
  calculationStatus: widget.calculationStatus,
  isCalculating:
    widget.calculationStatus === "pending" ||
    widget.calculationStatus === "running",
  createdTimestamp: widget.createdTimestamp.toISOString(),
  calculationRequestedTimestamp:
    widget.calculationRequestedTimestamp?.toISOString() ?? null,
  calculationStartedTimestamp:
    widget.calculationStartedTimestamp?.toISOString() ?? null,
  calculatedTimestamp: widget.calculatedTimestamp?.toISOString() ?? null,
  data: widget.data,
  calculationError: widget.calculationError ?? null,
});

const jsonEqual = (left: unknown, right: unknown): boolean =>
  JSON.stringify(left) === JSON.stringify(right);
