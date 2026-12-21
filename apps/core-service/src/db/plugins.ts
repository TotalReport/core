import { pluginArchives, plugins } from "@total-report/core-schema/schema";
import { and, asc, eq, inArray, ne, sql } from "drizzle-orm";
import { NodePgQueryResultHKT } from "drizzle-orm/node-postgres/session";
import { PgDatabase } from "drizzle-orm/pg-core/db";
import { db as defaultDB } from "./setup.js";

export type PluginState = (typeof plugins.$inferSelect)["state"];
export type PluginSource = (typeof plugins.$inferSelect)["source"];
export type PluginEntity = typeof plugins.$inferSelect;
export type PluginInsert = typeof plugins.$inferInsert;
export type PluginPatch = Partial<Omit<PluginInsert, "id">>;

export class PluginsDAO {
  db: PgDatabase<NodePgQueryResultHKT, Record<string, unknown>>;

  constructor(
    db: PgDatabase<NodePgQueryResultHKT, Record<string, unknown>> = defaultDB,
  ) {
    this.db = db;
  }

  async findAll(): Promise<PluginEntity[]> {
    return await this.db.select().from(plugins).orderBy(asc(plugins.name));
  }

  async findById(id: string): Promise<PluginEntity | undefined> {
    const rows = await this.db
      .select()
      .from(plugins)
      .where(eq(plugins.id, id))
      .limit(1);
    return rows[0];
  }

  async findByStates(states: PluginState[]): Promise<PluginEntity[]> {
    return await this.db
      .select()
      .from(plugins)
      .where(inArray(plugins.state, states))
      .orderBy(asc(plugins.jobRequestedTimestamp), asc(plugins.id));
  }

  async insert(row: PluginInsert): Promise<PluginEntity> {
    const rows = await this.db.insert(plugins).values(row).returning();
    return rows[0]!;
  }

  async update(id: string, patch: PluginPatch): Promise<PluginEntity> {
    const rows = await this.db
      .update(plugins)
      .set({ ...patch, updatedTimestamp: new Date() })
      .where(eq(plugins.id, id))
      .returning();
    return rows[0]!;
  }

  /**
   * Moves the plugin to `next` only when it is in one of `from`; returns
   * undefined when another request changed the state first.
   */
  async transition(
    id: string,
    from: PluginState[],
    next: PluginState,
    patch: PluginPatch = {},
  ): Promise<PluginEntity | undefined> {
    const rows = await this.db
      .update(plugins)
      .set({ ...patch, state: next, updatedTimestamp: new Date() })
      .where(and(eq(plugins.id, id), inArray(plugins.state, from)))
      .returning();
    return rows[0];
  }

  async deleteById(id: string): Promise<void> {
    await this.db.delete(plugins).where(eq(plugins.id, id));
  }

  /** Wakes `widget-worker` (`LISTEN plugin_jobs`) after a job is requested. */
  async notifyJobRequested(): Promise<void> {
    await this.db.execute(sql`SELECT pg_notify('plugin_jobs', '')`);
  }

  async saveArchive(
    pluginId: string,
    version: string,
    archive: Buffer,
  ): Promise<void> {
    await this.db
      .insert(pluginArchives)
      .values({ pluginId, version, archive, createdTimestamp: new Date() })
      .onConflictDoUpdate({
        target: [pluginArchives.pluginId, pluginArchives.version],
        set: { archive, createdTimestamp: new Date() },
      });
  }

  async readArchive(
    pluginId: string,
    version: string,
  ): Promise<Buffer | undefined> {
    const rows = await this.db
      .select({ archive: pluginArchives.archive })
      .from(pluginArchives)
      .where(
        and(
          eq(pluginArchives.pluginId, pluginId),
          eq(pluginArchives.version, version),
        ),
      )
      .limit(1);
    return rows[0]?.archive;
  }

  async deleteArchivesExcept(pluginId: string, version: string): Promise<void> {
    await this.db
      .delete(pluginArchives)
      .where(
        and(
          eq(pluginArchives.pluginId, pluginId),
          ne(pluginArchives.version, version),
        ),
      );
  }

  async deleteArchives(pluginId: string): Promise<void> {
    await this.db
      .delete(pluginArchives)
      .where(eq(pluginArchives.pluginId, pluginId));
  }
}
