import { auditFields, creationAudit, updateAudit, type AuditFields } from "./audit.js";
import { dashboards } from "@total-report/core-schema/schema";
import { and, count, desc, eq, ilike } from "drizzle-orm";
import { NodePgQueryResultHKT } from "drizzle-orm/node-postgres/session";
import { PgDatabase } from "drizzle-orm/pg-core/db";
import { Paginated } from "../db-common/types.js";
import { assertUuidV7 } from "../utils/uuid-v7.js";
import { db as defaultDB } from "./setup.js";

export type DashboardEntity = Omit<AuditFields, "updatedByUserId"> & {
  updatedByUserId: number | null;
  id: string;
  title: string;
  variables: Record<string, unknown>;
  createdTimestamp: Date;
  updatedTimestamp: Date;
};

export class DashboardsDAO {
  db: PgDatabase<NodePgQueryResultHKT, Record<string, unknown>>;

  constructor(
    db: PgDatabase<NodePgQueryResultHKT, Record<string, unknown>> = defaultDB,
  ) {
    this.db = db;
  }

  async create(args: {
    id: string;
    title: string;
    variables?: Record<string, unknown>;
  }, userId: number): Promise<DashboardEntity> {
    assertUuidV7(args.id);
    const now = new Date();
    const rows = await this.db
      .insert(dashboards)
      .values({
        id: args.id,
        title: args.title,
        variables: args.variables ?? {},
        ...creationAudit(userId, now),
      })
      .returning();
    return toEntity(rows[0]!);
  }

  async findById(id: string): Promise<DashboardEntity | undefined> {
    const rows = await this.db
      .select()
      .from(dashboards)
      .where(eq(dashboards.id, id))
      .limit(1);
    const row = rows[0];
    return row === undefined ? undefined : toEntity(row);
  }

  async find(params: {
    titleContains?: string;
    limit: number;
    offset: number;
  }): Promise<Paginated<DashboardEntity>> {
    const filters = [];
    if (params.titleContains && params.titleContains.length > 0) {
      filters.push(
        ilike(
          dashboards.title,
          `%${params.titleContains.replace(/[%_]/g, "\\$&")}%`,
        ),
      );
    }
    const whereClause = filters.length > 0 ? and(...filters) : undefined;

    const items = await this.db
      .select()
      .from(dashboards)
      .where(whereClause)
      .orderBy(desc(dashboards.updatedTimestamp), desc(dashboards.id))
      .limit(params.limit)
      .offset(params.offset);

    const total =
      (
        await this.db
          .select({ value: count() })
          .from(dashboards)
          .where(whereClause)
      ).at(0)?.value ?? 0;

    return {
      items: items.map(toEntity),
      pagination: {
        total,
        limit: params.limit,
        offset: params.offset,
      },
    };
  }

  async update(
    id: string,
    patch: { title?: string; variables?: Record<string, unknown> },
    userId: number,
  ): Promise<DashboardEntity | undefined> {
    if (patch.title === undefined && patch.variables === undefined) {
      return this.findById(id);
    }
    const updates: {
      title?: string;
      variables?: Record<string, unknown>;
      updatedTimestamp: Date;
      updatedByUserId: number;
    } = updateAudit(userId);
    if (patch.title !== undefined) {
      updates.title = patch.title;
    }
    if (patch.variables !== undefined) {
      updates.variables = patch.variables;
    }

    const rows = await this.db
      .update(dashboards)
      .set(updates)
      .where(eq(dashboards.id, id))
      .returning();
    const row = rows[0];
    return row === undefined ? undefined : toEntity(row);
  }

  async touchUpdatedTimestamp(id: string, userId: number): Promise<void> {
    await this.db
      .update(dashboards)
      .set(updateAudit(userId))
      .where(eq(dashboards.id, id));
  }

  async deleteById(id: string): Promise<boolean> {
    const rows = await this.db
      .delete(dashboards)
      .where(eq(dashboards.id, id))
      .returning({ id: dashboards.id });
    return rows.length > 0;
  }
}

const toEntity = (row: {
  id: string;
  title: string;
  variables: Record<string, unknown>;
  createdTimestamp: Date;
  updatedTimestamp: Date;
  createdByUserId: number;
  updatedByUserId: number | null;
}): DashboardEntity => ({
  id: row.id,
  title: row.title,
  variables: row.variables,
  createdTimestamp: row.createdTimestamp,
  createdByUserId: row.createdByUserId,
  updatedTimestamp: row.updatedTimestamp,
  updatedByUserId: row.updatedByUserId,
});
