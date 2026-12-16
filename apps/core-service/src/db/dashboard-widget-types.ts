import { dashboardWidgetTypes } from "@total-report/core-schema/schema";
import { eq } from "drizzle-orm";
import { NodePgQueryResultHKT } from "drizzle-orm/node-postgres/session";
import { PgDatabase } from "drizzle-orm/pg-core/db";
import { db as defaultDB } from "./setup.js";

export type DashboardWidgetTypeEntity = {
  id: string;
  title: string;
  configSchema: Record<string, unknown>;
  dataSchema: Record<string, unknown>;
  createdTimestamp: Date;
};

export class DashboardWidgetTypesDAO {
  db: PgDatabase<NodePgQueryResultHKT, Record<string, unknown>>;

  constructor(
    db: PgDatabase<NodePgQueryResultHKT, Record<string, unknown>> = defaultDB,
  ) {
    this.db = db;
  }

  async findAll(): Promise<DashboardWidgetTypeEntity[]> {
    const rows = await this.db
      .select()
      .from(dashboardWidgetTypes)
      .orderBy(dashboardWidgetTypes.id);
    return rows.map(toEntity);
  }

  async findById(id: string): Promise<DashboardWidgetTypeEntity | undefined> {
    const rows = await this.db
      .select()
      .from(dashboardWidgetTypes)
      .where(eq(dashboardWidgetTypes.id, id))
      .limit(1);
    const row = rows[0];
    return row === undefined ? undefined : toEntity(row);
  }
}

const toEntity = (row: {
  id: string;
  title: string;
  configSchema: Record<string, unknown>;
  dataSchema: Record<string, unknown>;
  createdTimestamp: Date;
}): DashboardWidgetTypeEntity => ({
  id: row.id,
  title: row.title,
  configSchema: row.configSchema,
  dataSchema: row.dataSchema,
  createdTimestamp: row.createdTimestamp,
});
