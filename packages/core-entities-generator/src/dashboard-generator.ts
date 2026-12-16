import { faker } from "@faker-js/faker";
import type {
  CreateDashboardResponse,
  CreateDashboardWidgetResponse,
  DashboardDetail,
} from "@total-report/core-contract/client";
import { ClientType } from "./types.js";
import { capitalizeFirstLetter } from "./utils-string.js";
import { assertEquals, newUuidV7 } from "./utils.js";

export class DashboardsGenerator {
  client: ClientType;

  constructor(client: ClientType) {
    this.client = client;
  }

  async create(
    args: GenerateDashboard | undefined = undefined,
  ): Promise<CreateDashboardResponse> {
    const title =
      args?.title ??
      capitalizeFirstLetter(
        faker.word.adjective() + " " + faker.word.noun() + " dashboard",
      );

    const response = await this.client.createDashboard({
      body: {
        id: args?.id ?? newUuidV7(),
        title,
        variables: args?.variables ?? {},
      },
    });

    assertEquals(
      response.status,
      201,
      `Failed to create dashboard. Server response status ${response.status}, body ${JSON.stringify(response.body)}`,
    );

    return response.body as CreateDashboardResponse;
  }

  async createWidget(
    dashboardId: string,
    args: GenerateDashboardWidget,
  ): Promise<CreateDashboardWidgetResponse> {
    const response = await this.client.createDashboardWidget({
      params: { dashboardId },
      body: {
        id: args.id ?? newUuidV7(),
        typeId: args.typeId,
        title:
          args.title ??
          capitalizeFirstLetter(faker.word.noun() + " " + faker.word.verb()),
        config: args.config,
        layoutW: args.layoutW ?? 6,
        layoutH: args.layoutH ?? 2,
        disabled: args.disabled ?? false,
      },
    });

    assertEquals(
      response.status,
      201,
      `Failed to create dashboard widget. Server response status ${response.status}, body ${JSON.stringify(response.body)}`,
    );

    return response.body as CreateDashboardWidgetResponse;
  }

  async read(id: string): Promise<DashboardDetail> {
    const response = await this.client.readDashboard({ params: { id } });
    assertEquals(
      response.status,
      200,
      `Failed to read dashboard. Server response status ${response.status}, body ${JSON.stringify(response.body)}`,
    );
    return response.body as DashboardDetail;
  }

  async waitUntilWidgetSettled(params: {
    dashboardId: string;
    widgetId: string;
    timeoutMs?: number;
  }): Promise<CreateDashboardWidgetResponse> {
    const timeoutMs = params.timeoutMs ?? 10_000;
    const started = Date.now();
    while (Date.now() - started < timeoutMs) {
      const response = await this.client.readDashboardWidget({
        params: {
          dashboardId: params.dashboardId,
          widgetId: params.widgetId,
        },
      });
      assertEquals(
        response.status,
        200,
        `Failed to read dashboard widget while waiting. Server response status ${response.status}, body ${JSON.stringify(response.body)}`,
      );
      const widget = response.body as CreateDashboardWidgetResponse;
      if (
        widget.calculationStatus === "ready" ||
        widget.calculationStatus === "failed"
      ) {
        return widget;
      }
      await new Promise((resolve) => setTimeout(resolve, 50));
    }
    throw new Error(
      `Timed out waiting for widget ${params.widgetId} to settle after ${timeoutMs}ms.`,
    );
  }

  async deleteAll(): Promise<void> {
    const response = await this.client.findDashboards({
      query: { limit: 1000000, offset: 0 },
    });
    if (response.status !== 200) {
      throw new Error(
        `Failed to find dashboards for deletion. Server response status ${response.status}, body ${JSON.stringify(response.body)}`,
      );
    }
    const body = response.body as { items: Array<{ id: string }> };
    for (const dashboard of body.items) {
      await this.client.deleteDashboard({ params: { id: dashboard.id } });
    }
  }
}

export type GenerateDashboard = {
  id?: string;
  title?: string;
  variables?: Record<string, unknown>;
};

export type GenerateDashboardWidget = {
  id?: string;
  typeId: string;
  title?: string;
  config: Record<string, unknown>;
  layoutW?: number;
  layoutH?: number;
  disabled?: boolean;
};
