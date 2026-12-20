import { dashboardWidgetTypes } from "@total-report/core-schema/schema";
import { asc, eq, inArray, sql } from "drizzle-orm";
import { NodePgQueryResultHKT } from "drizzle-orm/node-postgres/session";
import { PgDatabase } from "drizzle-orm/pg-core/db";
import { ConflictError } from "../errors/errors.js";
import { db as defaultDB } from "./setup.js";

export type DashboardWidgetTypeEntity = {
  id: string;
  pluginId: string | null;
  title: string;
  configSchema: Record<string, unknown>;
  dataSchema: Record<string, unknown>;
  createdTimestamp: Date;
};

export type DashboardWidgetTypeDefinition = {
  id: string;
  title: string;
  configSchema: Record<string, unknown>;
  dataSchema: Record<string, unknown>;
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

  async findByPluginId(pluginId: string): Promise<DashboardWidgetTypeEntity[]> {
    const rows = await this.db
      .select()
      .from(dashboardWidgetTypes)
      .where(eq(dashboardWidgetTypes.pluginId, pluginId))
      .orderBy(asc(dashboardWidgetTypes.id));
    return rows.map(toEntity);
  }

  /**
   * Stores the plugin's widget types. Rows without a plugin (created before
   * plugins existed) are adopted; rows of another plugin are a conflict.
   */
  async upsertForPlugin(
    pluginId: string,
    definitions: DashboardWidgetTypeDefinition[],
  ): Promise<void> {
    if (definitions.length === 0) {
      return;
    }
    const existing = await this.db
      .select({
        id: dashboardWidgetTypes.id,
        pluginId: dashboardWidgetTypes.pluginId,
      })
      .from(dashboardWidgetTypes)
      .where(
        inArray(
          dashboardWidgetTypes.id,
          definitions.map((definition) => definition.id),
        ),
      );
    const taken = existing.find(
      (row) => row.pluginId !== null && row.pluginId !== pluginId,
    );
    if (taken !== undefined) {
      throw new ConflictError(
        `Widget type "${taken.id}" is registered by plugin "${taken.pluginId}".`,
      );
    }
    await this.db
      .insert(dashboardWidgetTypes)
      .values(
        definitions.map((definition) => ({
          id: definition.id,
          pluginId,
          title: definition.title,
          configSchema: definition.configSchema,
          dataSchema: definition.dataSchema,
          createdTimestamp: new Date(),
        })),
      )
      .onConflictDoUpdate({
        target: dashboardWidgetTypes.id,
        set: {
          pluginId: sql`excluded.plugin_id`,
          title: sql`excluded.title`,
          configSchema: sql`excluded.config_schema`,
          dataSchema: sql`excluded.data_schema`,
        },
      });
  }

  async deleteByIds(ids: string[]): Promise<void> {
    if (ids.length === 0) {
      return;
    }
    await this.db
      .delete(dashboardWidgetTypes)
      .where(inArray(dashboardWidgetTypes.id, ids));
  }
}

const toEntity = (row: {
  id: string;
  pluginId: string | null;
  title: string;
  configSchema: Record<string, unknown>;
  dataSchema: Record<string, unknown>;
  createdTimestamp: Date;
}): DashboardWidgetTypeEntity => ({
  id: row.id,
  pluginId: row.pluginId,
  title: row.title,
  configSchema: row.configSchema,
  dataSchema: row.dataSchema,
  createdTimestamp: row.createdTimestamp,
});
