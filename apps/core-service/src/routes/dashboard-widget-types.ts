import type {
  FindDashboardWidgetTypesData,
  ReadDashboardWidgetTypeData,
} from "@total-report/core-contract/client/types";
import { isWidgetTypeAvailable } from "../dashboards/compute-registry.js";
import {
  DashboardWidgetTypesDAO,
  type DashboardWidgetTypeEntity,
} from "../db/dashboard-widget-types.js";
import type { RouteHandler } from "../utils/route-handler.js";

export const findDashboardWidgetTypesRoute: RouteHandler<
  FindDashboardWidgetTypesData
> = async () => {
  const items = await new DashboardWidgetTypesDAO().findAll();
  return {
    status: 200,
    body: {
      items: items
        .filter((item) => isWidgetTypeAvailable(item.id))
        .map(toResponse),
    },
  };
};

export const readDashboardWidgetTypeRoute: RouteHandler<
  ReadDashboardWidgetTypeData
> = async ({ params }) => {
  const item = await new DashboardWidgetTypesDAO().findById(params.id);
  if (item === undefined) {
    return { status: 404, body: {} };
  }
  return { status: 200, body: toResponse(item) };
};

const toResponse = (item: DashboardWidgetTypeEntity) => ({
  id: item.id,
  pluginId: item.pluginId,
  title: item.title,
  configSchema: item.configSchema,
  dataSchema: item.dataSchema,
  createdTimestamp: item.createdTimestamp.toISOString(),
});
