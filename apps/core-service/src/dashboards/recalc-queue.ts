import { DashboardWidgetsDAO } from "../db/dashboard-widgets.js";
import { DashboardsDAO } from "../db/dashboards.js";
import {
  DashboardVarResolveError,
  resolveDashboardConfig,
} from "../utils/dashboard-var-resolver.js";
import { runWidgetCompute } from "./compute-registry.js";

const CALCULATION_TIMEOUT_MS = 60_000;

type QueueItem = {
  dashboardId: string;
  widgetId: string;
};

const queue: QueueItem[] = [];
let processing = false;

export const enqueueWidgetRecalculation = (
  dashboardId: string,
  widgetId: string,
): void => {
  queue.push({ dashboardId, widgetId });
  void processQueue();
};

export const enqueueDashboardRecalculation = async (
  dashboardId: string,
): Promise<string[]> => {
  const widgets = await new DashboardWidgetsDAO().findByDashboardId(
    dashboardId,
  );
  const ids = widgets
    .filter((widget) => !widget.disabled)
    .map((widget) => widget.id);
  if (ids.length === 0) {
    return [];
  }
  await new DashboardWidgetsDAO().markPending(ids);
  for (const widgetId of ids) {
    enqueueWidgetRecalculation(dashboardId, widgetId);
  }
  return ids;
};

export const enqueueSingleWidgetRecalculation = async (
  dashboardId: string,
  widgetId: string,
): Promise<void> => {
  await new DashboardWidgetsDAO().markPending([widgetId]);
  enqueueWidgetRecalculation(dashboardId, widgetId);
};

const processQueue = async (): Promise<void> => {
  if (processing) {
    return;
  }
  processing = true;
  try {
    while (queue.length > 0) {
      const item = queue.shift()!;
      await calculateWidget(item.dashboardId, item.widgetId);
    }
  } finally {
    processing = false;
    if (queue.length > 0) {
      void processQueue();
    }
  }
};

const calculateWidget = async (
  dashboardId: string,
  widgetId: string,
): Promise<void> => {
  const widgetsDao = new DashboardWidgetsDAO();
  const dashboardsDao = new DashboardsDAO();

  const widget = await widgetsDao.findById(dashboardId, widgetId);
  if (widget === undefined) {
    return;
  }
  if (widget.disabled) {
    return;
  }

  const dashboard = await dashboardsDao.findById(dashboardId);
  if (dashboard === undefined) {
    await widgetsDao.markFailed(widgetId, "Dashboard not found.");
    return;
  }

  await widgetsDao.markRunning(widgetId);

  try {
    const resolved = resolveDashboardConfig(
      widget.config,
      dashboard.variables,
    );
    if (
      resolved === null ||
      typeof resolved !== "object" ||
      Array.isArray(resolved)
    ) {
      throw new Error("Resolved widget config must be a JSON object.");
    }

    const data = await withTimeout(
      runWidgetCompute(widget.typeId, resolved as Record<string, unknown>),
      CALCULATION_TIMEOUT_MS,
    );
    await widgetsDao.markReady(widgetId, data);
  } catch (error) {
    const message =
      error instanceof DashboardVarResolveError || error instanceof Error
        ? error.message
        : "Widget calculation failed.";
    await widgetsDao.markFailed(widgetId, message);
  }
};

const withTimeout = async <T>(
  promise: Promise<T>,
  timeoutMs: number,
): Promise<T> => {
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    return await Promise.race([
      promise,
      new Promise<T>((_, reject) => {
        timer = setTimeout(() => {
          reject(
            new Error(`Widget calculation timed out after ${timeoutMs}ms.`),
          );
        }, timeoutMs);
      }),
    ]);
  } finally {
    if (timer !== undefined) {
      clearTimeout(timer);
    }
  }
};
