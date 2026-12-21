import { dashboardWidgetTypes, plugins } from "@total-report/core-schema/schema";
import { and, asc, eq, inArray, sql } from "drizzle-orm";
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

const ACTIVE_PLUGIN_STATES = ["installed", "upgrading"] as const;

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

  /** Returns only widget types whose owning plugin is currently active. */
  async findAvailable(): Promise<DashboardWidgetTypeEntity[]> {
    const rows = await this.db
      .select({
        id: dashboardWidgetTypes.id,
        pluginId: dashboardWidgetTypes.pluginId,
        title: dashboardWidgetTypes.title,
        configSchema: dashboardWidgetTypes.configSchema,
        dataSchema: dashboardWidgetTypes.dataSchema,
        createdTimestamp: dashboardWidgetTypes.createdTimestamp,
      })
      .from(dashboardWidgetTypes)
      .innerJoin(plugins, eq(dashboardWidgetTypes.pluginId, plugins.id))
      .where(inArray(plugins.state, [...ACTIVE_PLUGIN_STATES]))
      .orderBy(asc(dashboardWidgetTypes.id));
    return rows.map(toEntity);
  }

  async isAvailable(typeId: string): Promise<boolean> {
    const rows = await this.db
      .select({ id: dashboardWidgetTypes.id })
      .from(dashboardWidgetTypes)
      .innerJoin(plugins, eq(dashboardWidgetTypes.pluginId, plugins.id))
      .where(
        and(
          eq(dashboardWidgetTypes.id, typeId),
          inArray(plugins.state, [...ACTIVE_PLUGIN_STATES]),
        ),
      )
      .limit(1);
    return rows.length > 0;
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

  async findIdsByPluginIds(
    pluginIds: string[],
  ): Promise<Map<string, string[]>> {
    const map = new Map<string, string[]>();
    if (pluginIds.length === 0) {
      return map;
    }
    const rows = await this.db
      .select({
        id: dashboardWidgetTypes.id,
        pluginId: dashboardWidgetTypes.pluginId,
      })
      .from(dashboardWidgetTypes)
      .where(inArray(dashboardWidgetTypes.pluginId, pluginIds))
      .orderBy(asc(dashboardWidgetTypes.id));
    for (const row of rows) {
      if (row.pluginId === null) continue;
      const list = map.get(row.pluginId) ?? [];
      list.push(row.id);
      map.set(row.pluginId, list);
    }
    return map;
  }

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
