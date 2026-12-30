import {
  dashboardWidgets,
  savedFilters,
  type SavedFilterCriteriaByType,
  type SavedFilterType,
} from "@total-report/core-schema/schema";
import { and, count, desc, eq, type SQL } from "drizzle-orm";
import type { NodePgQueryResultHKT } from "drizzle-orm/node-postgres";
import type { PgDatabase } from "drizzle-orm/pg-core";
import { ConflictError, NotFoundError, ValidationError } from "../errors/errors.js";
import { assertUuidV7 } from "../utils/uuid-v7.js";
import { creationAudit, updateAudit } from "./audit.js";
import { db as defaultDB } from "./setup.js";

type Database = PgDatabase<NodePgQueryResultHKT, Record<string, unknown>>;
export type SavedFilterRecord = typeof savedFilters.$inferSelect;
export type SavedFilterSummaryRecord = Omit<
  SavedFilterRecord,
  "filter" | "isPublished"
>;

export type SavedFilterActor =
  | { userId: number; userType: "user" | "serviceAccount" }
  | {
      userId: number;
      userType: "plugin";
      calculation?: { widgetId: string; calculationId: string };
    };

type StoredCriteria = SavedFilterRecord["filter"];

export async function loadSavedFilterCriteria<T extends SavedFilterType>(
  db: Database,
  id: string,
  type: T,
): Promise<SavedFilterCriteriaByType[T]> {
  const [saved] = await db
    .select({ type: savedFilters.type, filter: savedFilters.filter })
    .from(savedFilters)
    .where(eq(savedFilters.id, id));
  if (saved === undefined) {
    throw new NotFoundError(`Saved filter "${id}" not found.`);
  }
  if (saved.type !== type) {
    throw new ValidationError(
      `Saved filter "${id}" applies to ${saved.type} and cannot be applied to ${type}.`,
    );
  }
  return saved.filter as SavedFilterCriteriaByType[T];
}

const summaryColumns = {
  id: savedFilters.id,
  type: savedFilters.type,
  name: savedFilters.name,
  widgetId: savedFilters.widgetId,
  calculationId: savedFilters.calculationId,
  createdTimestamp: savedFilters.createdTimestamp,
  createdByUserId: savedFilters.createdByUserId,
  updatedTimestamp: savedFilters.updatedTimestamp,
  updatedByUserId: savedFilters.updatedByUserId,
};

const writableBy = (id: string, actor: SavedFilterActor): SQL | undefined =>
  and(
    eq(savedFilters.id, id),
    actor.userType === "plugin"
      ? eq(savedFilters.createdByUserId, actor.userId)
      : undefined,
  );

const isUniqueViolation = (error: unknown): boolean => {
  let current: unknown = error;
  while (current !== null && typeof current === "object") {
    if ((current as { code?: unknown }).code === "23505") {
      return true;
    }
    current = (current as { cause?: unknown }).cause;
  }
  return false;
};

export class SavedFiltersDAO {
  db: Database;

  constructor(db: Database = defaultDB) {
    this.db = db;
  }

  async find(params: {
    type?: SavedFilterType;
    widgetId?: string;
    limit: number;
    offset: number;
  }): Promise<{ items: SavedFilterSummaryRecord[]; total: number }> {
    const where = and(
      params.type !== undefined ? eq(savedFilters.type, params.type) : undefined,
      params.widgetId !== undefined
        ? eq(savedFilters.widgetId, params.widgetId)
        : undefined,
    );
    const items = await this.db
      .select(summaryColumns)
      .from(savedFilters)
      .where(where)
      .orderBy(desc(savedFilters.createdTimestamp), desc(savedFilters.id))
      .limit(params.limit)
      .offset(params.offset);
    const [total] = await this.db
      .select({ value: count() })
      .from(savedFilters)
      .where(where);
    return { items, total: total?.value ?? 0 };
  }

  async findById(id: string): Promise<SavedFilterRecord | undefined> {
    const [row] = await this.db
      .select()
      .from(savedFilters)
      .where(eq(savedFilters.id, id));
    return row;
  }

  async create(
    args: {
      id: string;
      name: string;
      type?: SavedFilterType;
      filter: StoredCriteria;
    },
    actor: SavedFilterActor,
  ): Promise<SavedFilterRecord> {
    assertUuidV7(args.id);
    try {
      const calculation =
        actor.userType === "plugin" ? actor.calculation : undefined;
      return await this.db.transaction(async (tx) => {
        if (calculation !== undefined) {
          // Serialize with publishing the calculation, which deletes old filters.
          const [widget] = await tx
            .select({
              calculationId: dashboardWidgets.calculationId,
              calculationStatus: dashboardWidgets.calculationStatus,
            })
            .from(dashboardWidgets)
            .where(eq(dashboardWidgets.id, calculation.widgetId))
            .for("share");
          if (widget === undefined) {
            throw new NotFoundError("Dashboard widget not found.");
          }
          if (
            widget.calculationId !== calculation.calculationId ||
            widget.calculationStatus !== "running"
          ) {
            throw new ConflictError(
              "The widget calculation is no longer running.",
            );
          }
        }
        const [row] = await tx
          .insert(savedFilters)
          .values({
            id: args.id,
            name: args.name,
            type: args.type ?? "tests",
            filter: args.filter,
            widgetId: calculation?.widgetId ?? null,
            calculationId: calculation?.calculationId ?? null,
            ...creationAudit(actor.userId),
          })
          .returning();
        return row!;
      });
    } catch (error) {
      if (isUniqueViolation(error)) {
        throw new ConflictError(`Saved filter "${args.id}" already exists.`);
      }
      throw error;
    }
  }

  async update(
    id: string,
    args: { name?: string; filter?: StoredCriteria },
    actor: SavedFilterActor,
  ): Promise<SavedFilterRecord | undefined> {
    if (args.name === undefined && args.filter === undefined) {
      const [row] = await this.db
        .select()
        .from(savedFilters)
        .where(writableBy(id, actor));
      return row;
    }
    const [row] = await this.db
      .update(savedFilters)
      .set({
        ...(args.name !== undefined && { name: args.name }),
        ...(args.filter !== undefined && { filter: args.filter }),
        ...updateAudit(actor.userId),
      })
      .where(writableBy(id, actor))
      .returning();
    return row;
  }

  async delete(id: string, actor: SavedFilterActor): Promise<boolean> {
    const rows = await this.db
      .delete(savedFilters)
      .where(writableBy(id, actor))
      .returning({ id: savedFilters.id });
    return rows.length > 0;
  }
}
