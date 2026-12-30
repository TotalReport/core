import { auditFields, creationAudit, updateAudit, type AuditFields } from "./audit.js";
import { dashboards, dashboardWidgets } from "@total-report/core-schema/schema";
import { and, asc, count, eq, inArray, sql } from "drizzle-orm";
import { NodePgQueryResultHKT } from "drizzle-orm/node-postgres/session";
import { PgDatabase } from "drizzle-orm/pg-core/db";
import { assertUuidV7 } from "../utils/uuid-v7.js";
import { db as defaultDB } from "./setup.js";

export type DashboardWidgetCalculationStatus =
  | "idle"
  | "pending"
  | "running"
  | "ready"
  | "failed";

export type DashboardWidgetEntity = AuditFields & {
  id: string;
  dashboardId: string;
  typeId: string;
  title: string;
  config: Record<string, unknown>;
  priority: number;
  layoutW: number;
  layoutH: number;
  disabled: boolean;
  calculationStatus: DashboardWidgetCalculationStatus;
  createdTimestamp: Date;
  calculationRequestedTimestamp?: Date;
  calculationStartedTimestamp?: Date;
  calculatedTimestamp?: Date;
  data: Record<string, unknown> | unknown[] | null;
  calculationError?: string;
};

export class DashboardWidgetsDAO {
  db: PgDatabase<NodePgQueryResultHKT, Record<string, unknown>>;

  constructor(
    db: PgDatabase<NodePgQueryResultHKT, Record<string, unknown>> = defaultDB,
  ) {
    this.db = db;
  }

  async create(args: {
    id: string;
    dashboardId: string;
    typeId: string;
    title: string;
    config: Record<string, unknown>;
    priority: number;
    layoutW: number;
    layoutH: number;
    disabled: boolean;
  }, userId: number): Promise<DashboardWidgetEntity> {
    assertUuidV7(args.id);
    return await this.db.transaction(async (tx) => {
      const now = new Date();
      const rows = await tx
        .insert(dashboardWidgets)
        .values({
          id: args.id,
          dashboardId: args.dashboardId,
          typeId: args.typeId,
          title: args.title,
          config: args.config,
          priority: args.priority,
          layoutW: args.layoutW,
          layoutH: args.layoutH,
          disabled: args.disabled,
          calculationStatus: "idle",
          data: null,
          ...creationAudit(userId, now),
        })
        .returning();
      await tx
        .update(dashboards)
        .set(updateAudit(userId))
        .where(eq(dashboards.id, args.dashboardId));
      return toEntity(rows[0]!);
    });
  }

  async findByDashboardId(
    dashboardId: string,
  ): Promise<DashboardWidgetEntity[]> {
    const rows = await this.db
      .select()
      .from(dashboardWidgets)
      .where(eq(dashboardWidgets.dashboardId, dashboardId))
      .orderBy(asc(dashboardWidgets.priority), asc(dashboardWidgets.id));
    return rows.map(toEntity);
  }

  async findById(
    dashboardId: string,
    widgetId: string,
  ): Promise<DashboardWidgetEntity | undefined> {
    const rows = await this.db
      .select()
      .from(dashboardWidgets)
      .where(
        and(
          eq(dashboardWidgets.dashboardId, dashboardId),
          eq(dashboardWidgets.id, widgetId),
        ),
      )
      .limit(1);
    const row = rows[0];
    return row === undefined ? undefined : toEntity(row);
  }

  async update(
    dashboardId: string,
    widgetId: string,
    patch: {
      title?: string;
      config?: Record<string, unknown>;
      priority?: number;
      layoutW?: number;
      layoutH?: number;
      disabled?: boolean;
    },
    userId: number,
  ): Promise<DashboardWidgetEntity | undefined> {
    const updates: Partial<{
      title: string;
      config: Record<string, unknown>;
      priority: number;
      layoutW: number;
      layoutH: number;
      disabled: boolean;
    }> = {};
    if (patch.title !== undefined) updates.title = patch.title;
    if (patch.config !== undefined) updates.config = patch.config;
    if (patch.priority !== undefined) updates.priority = patch.priority;
    if (patch.layoutW !== undefined) updates.layoutW = patch.layoutW;
    if (patch.layoutH !== undefined) updates.layoutH = patch.layoutH;
    if (patch.disabled !== undefined) updates.disabled = patch.disabled;

    if (Object.keys(updates).length === 0) {
      return this.findById(dashboardId, widgetId);
    }

    return await this.db.transaction(async (tx) => {
      const audit = updateAudit(userId);
      const rows = await tx
        .update(dashboardWidgets)
        .set({ ...updates, ...audit })
        .where(
          and(
            eq(dashboardWidgets.dashboardId, dashboardId),
            eq(dashboardWidgets.id, widgetId),
          ),
        )
        .returning();
      const row = rows[0];
      if (row === undefined) return undefined;
      await tx
        .update(dashboards)
        .set(audit)
        .where(eq(dashboards.id, dashboardId));
      return toEntity(row);
    });
  }

  async updateLayout(
    dashboardId: string,
    items: Array<{
      widgetId: string;
      layoutW: number;
      layoutH: number;
    }>,
    userId: number,
  ): Promise<DashboardWidgetEntity[]> {
    return await this.db.transaction(async (tx) => {
      const audit = updateAudit(userId);
      for (const item of items) {
        await tx
          .update(dashboardWidgets)
          .set({
            layoutW: item.layoutW,
            layoutH: item.layoutH,
            ...audit,
          })
          .where(
            and(
              eq(dashboardWidgets.dashboardId, dashboardId),
              eq(dashboardWidgets.id, item.widgetId),
            ),
          );
      }
      const rows = await tx
        .select()
        .from(dashboardWidgets)
        .where(eq(dashboardWidgets.dashboardId, dashboardId))
        .orderBy(asc(dashboardWidgets.priority), asc(dashboardWidgets.id));
      if (items.length > 0) {
        await tx
          .update(dashboards)
          .set(audit)
          .where(eq(dashboards.id, dashboardId));
      }
      return rows.map(toEntity);
    });
  }

  async setPriorities(
    dashboardId: string,
    items: Array<{ id: string; priority: number }>,
    userId: number,
  ): Promise<void> {
    await this.db.transaction(async (tx) => {
      const audit = updateAudit(userId);
      for (const item of items) {
        await tx
          .update(dashboardWidgets)
          .set({ priority: item.priority, ...audit })
          .where(
            and(
              eq(dashboardWidgets.dashboardId, dashboardId),
              eq(dashboardWidgets.id, item.id),
            ),
          );
      }
      if (items.length > 0) {
        await tx
          .update(dashboards)
          .set(audit)
          .where(eq(dashboards.id, dashboardId));
      }
    });
  }

  async markPending(widgetIds: string[]): Promise<void> {
    if (widgetIds.length === 0) {
      return;
    }
    const now = new Date();
    await this.db
      .update(dashboardWidgets)
      .set({
        calculationStatus: "pending",
        calculationRequestedTimestamp: now,
        calculationError: null,
      })
      .where(inArray(dashboardWidgets.id, widgetIds));
    await this.db.execute(sql`SELECT pg_notify('widget_calculations', '')`);
  }

  async markRunning(widgetId: string): Promise<void> {
    await this.db
      .update(dashboardWidgets)
      .set({
        calculationStatus: "running",
        calculationStartedTimestamp: new Date(),
      })
      .where(eq(dashboardWidgets.id, widgetId));
  }

  async markReady(
    widgetId: string,
    data: Record<string, unknown> | unknown[],
  ): Promise<DashboardWidgetEntity | undefined> {
    const rows = await this.db
      .update(dashboardWidgets)
      .set({
        calculationStatus: "ready",
        data,
        calculatedTimestamp: new Date(),
        calculationError: null,
      })
      .where(eq(dashboardWidgets.id, widgetId))
      .returning();
    const row = rows[0];
    return row === undefined ? undefined : toEntity(row);
  }

  async markFailed(
    widgetId: string,
    error: string,
  ): Promise<DashboardWidgetEntity | undefined> {
    const rows = await this.db
      .update(dashboardWidgets)
      .set({
        calculationStatus: "failed",
        calculationError: error,
        calculatedTimestamp: new Date(),
      })
      .where(eq(dashboardWidgets.id, widgetId))
      .returning();
    const row = rows[0];
    return row === undefined ? undefined : toEntity(row);
  }

  async deleteById(
    dashboardId: string,
    widgetId: string,
    userId: number,
  ): Promise<boolean> {
    return await this.db.transaction(async (tx) => {
      const rows = await tx
        .delete(dashboardWidgets)
        .where(
          and(
            eq(dashboardWidgets.dashboardId, dashboardId),
            eq(dashboardWidgets.id, widgetId),
          ),
        )
        .returning({ id: dashboardWidgets.id });
      if (rows.length === 0) return false;
      await tx
        .update(dashboards)
        .set(updateAudit(userId))
        .where(eq(dashboards.id, dashboardId));
      return true;
    });
  }

  /** Widgets of the given types, grouped by dashboard. */
  async countByTypeIdsPerDashboard(
    typeIds: string[],
  ): Promise<Array<{ id: string; title: string; widgetCount: number }>> {
    if (typeIds.length === 0) {
      return [];
    }
    return await this.db
      .select({
        id: dashboards.id,
        title: dashboards.title,
        widgetCount: count(),
      })
      .from(dashboardWidgets)
      .innerJoin(dashboards, eq(dashboardWidgets.dashboardId, dashboards.id))
      .where(inArray(dashboardWidgets.typeId, typeIds))
      .groupBy(dashboards.id, dashboards.title)
      .orderBy(asc(dashboards.title), asc(dashboards.id));
  }

  /** Deletes up to `limit` widgets of the given types; returns how many. */
  async deleteBatchByTypeIds(typeIds: string[], limit: number): Promise<number> {
    if (typeIds.length === 0) {
      return 0;
    }
    const batch = this.db
      .select({ id: dashboardWidgets.id })
      .from(dashboardWidgets)
      .where(inArray(dashboardWidgets.typeId, typeIds))
      .limit(limit);
    const rows = await this.db
      .delete(dashboardWidgets)
      .where(inArray(dashboardWidgets.id, batch))
      .returning({ dashboardId: dashboardWidgets.dashboardId });
    const dashboardIds = [...new Set(rows.map((row) => row.dashboardId))];
    if (dashboardIds.length > 0) {
      await this.db
        .update(dashboards)
        .set({ updatedTimestamp: new Date() })
        .where(inArray(dashboards.id, dashboardIds));
    }
    return rows.length;
  }
}

const toEntity = (row: {
  id: string;
  dashboardId: string;
  typeId: string;
  title: string;
  config: Record<string, unknown>;
  priority: number;
  layoutW: number;
  layoutH: number;
  disabled: boolean;
  calculationStatus: DashboardWidgetCalculationStatus;
  createdTimestamp: Date;
  calculationRequestedTimestamp: Date | null;
  calculationStartedTimestamp: Date | null;
  calculatedTimestamp: Date | null;
  data: unknown;
  calculationError: string | null;
  createdByUserId: number;
  updatedTimestamp: Date;
  updatedByUserId: number;
}): DashboardWidgetEntity => ({
  id: row.id,
  dashboardId: row.dashboardId,
  typeId: row.typeId,
  title: row.title,
  config: row.config,
  priority: row.priority,
  layoutW: row.layoutW,
  layoutH: row.layoutH,
  disabled: row.disabled,
  calculationStatus: row.calculationStatus,
  calculationRequestedTimestamp:
    row.calculationRequestedTimestamp ?? undefined,
  calculationStartedTimestamp: row.calculationStartedTimestamp ?? undefined,
  calculatedTimestamp: row.calculatedTimestamp ?? undefined,
  data: (row.data as Record<string, unknown> | unknown[] | null) ?? null,
  calculationError: row.calculationError ?? undefined,
  ...auditFields(row),
});
