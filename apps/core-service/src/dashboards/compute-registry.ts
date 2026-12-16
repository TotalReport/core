import {
  testEntities,
  testStatuses,
} from "@total-report/core-schema/schema";
import { DEFAULT_DASHBOARD_WIDGET_TYPES } from "@total-report/core-schema/constants";
import { and, count, desc, eq, inArray, sql, SQLWrapper } from "drizzle-orm";
import { NodePgQueryResultHKT } from "drizzle-orm/node-postgres/session";
import { PgDatabase } from "drizzle-orm/pg-core/db";
import type { Attribute } from "../db/attributes.js";
import { sqlColumns } from "../db/sql-helpers.js";
import { db as defaultDB } from "../db/setup.js";
import { TestAttributesDAO } from "../db/test-attributes.js";

export type WidgetComputeContext = {
  config: Record<string, unknown>;
  db: PgDatabase<NodePgQueryResultHKT, Record<string, unknown>>;
};

export type WidgetComputeFn = (
  ctx: WidgetComputeContext,
) => Promise<Record<string, unknown> | unknown[]>;

const TEXT_ID = DEFAULT_DASHBOARD_WIDGET_TYPES.TEXT.id;
const STATUS_COUNTS_ID =
  DEFAULT_DASHBOARD_WIDGET_TYPES.UNIQUE_TEST_STATUS_COUNTS.id;

const computeText: WidgetComputeFn = async ({ config }) => {
  const content = config["content"];
  if (typeof content !== "string") {
    throw new Error('Text widget config requires string "content".');
  }
  return { content };
};

const computeUniqueTestStatusCounts: WidgetComputeFn = async ({
  config,
  db,
}) => {
  const entityTypes = normalizeEntityTypes(config["entityTypes"]);
  const attributes = normalizeAttributes(config["attributes"]);
  const uniqueness = normalizeUniqueness(config["uniqueness"]);

  const filters: SQLWrapper[] = [];
  if (entityTypes !== undefined) {
    filters.push(inArray(testEntities.entityType, entityTypes));
  }
  const attrDao = new TestAttributesDAO(db);
  for (const attribute of attributes) {
    filters.push(attrDao.exists(attribute));
  }
  const whereClause = filters.length > 0 ? and(...filters) : undefined;

  const partitionBy =
    uniqueness === "overall"
      ? sqlColumns(
          testEntities.entityType,
          testEntities.testCaseId,
          testEntities.parametersHash,
          testEntities.externalParametersHash,
        )
      : sqlColumns(
          testEntities.entityType,
          testEntities.testCaseId,
          testEntities.parametersHash,
        );

  const ranked = db.$with("unique_tests").as(
    db
      .select({
        entityType: testEntities.entityType,
        statusId: testEntities.statusId,
        repeatCounter: sql`ROW_NUMBER() over (partition by ${partitionBy} order by ${desc(testEntities.finishedTimestamp)}, ${desc(testEntities.id)})`.as(
          "repeat_counter",
        ),
      })
      .from(testEntities)
      .where(whereClause),
  );

  const result = await db
    .with(ranked)
    .select({
      entityType: ranked.entityType,
      statusGroupId: testStatuses.groupId,
      statusId: ranked.statusId,
      count: count(),
    })
    .from(ranked)
    .leftJoin(testStatuses, eq(ranked.statusId, testStatuses.id))
    .where(eq(ranked.repeatCounter, 1))
    .groupBy(ranked.entityType, testStatuses.groupId, ranked.statusId)
    .execute();

  // Snapshot resolved filters with counts so UI drill-downs match the calc
  // (widget.config may still contain unresolved ${var} placeholders).
  return {
    attributes,
    uniqueness,
    entityTypes: entityTypes ?? null,
    counts: result.map((row) => ({
      entityType: row.entityType,
      statusGroupId: row.statusGroupId ?? null,
      statusId: row.statusId ?? null,
      count: row.count,
    })),
  };
};

const normalizeEntityTypes = (
  value: unknown,
): Array<"beforeTest" | "test" | "afterTest"> | undefined => {
  if (!Array.isArray(value) || value.length === 0) {
    return undefined;
  }
  const allowed = new Set(["beforeTest", "test", "afterTest"]);
  const result: Array<"beforeTest" | "test" | "afterTest"> = [];
  for (const item of value) {
    if (typeof item === "string" && allowed.has(item)) {
      result.push(item as "beforeTest" | "test" | "afterTest");
    }
  }
  return result.length > 0 ? result : undefined;
};

const normalizeAttributes = (value: unknown): Attribute[] => {
  if (!Array.isArray(value)) {
    return [];
  }
  const result: Attribute[] = [];
  for (const item of value) {
    if (typeof item === "string" && item.length > 0) {
      result.push({ value: item });
      continue;
    }
    if (item === null || typeof item !== "object") {
      continue;
    }
    const record = item as Record<string, unknown>;
    if (typeof record["value"] !== "string") {
      continue;
    }
    const key = record["key"];
    if (typeof key === "string" && key.length > 0) {
      result.push({ key, value: record["value"] });
    } else {
      result.push({ value: record["value"] });
    }
  }
  return result;
};

const normalizeUniqueness = (value: unknown): "params" | "overall" => {
  return value === "overall" ? "overall" : "params";
};

const registry = new Map<string, WidgetComputeFn>([
  [TEXT_ID, computeText],
  [STATUS_COUNTS_ID, computeUniqueTestStatusCounts],
]);

export const getWidgetComputeFn = (
  typeId: string,
): WidgetComputeFn | undefined => registry.get(typeId);

export const registerWidgetComputeFn = (
  typeId: string,
  fn: WidgetComputeFn,
): void => {
  registry.set(typeId, fn);
};

export const runWidgetCompute = async (
  typeId: string,
  config: Record<string, unknown>,
  db: PgDatabase<NodePgQueryResultHKT, Record<string, unknown>> = defaultDB,
): Promise<Record<string, unknown> | unknown[]> => {
  const fn = getWidgetComputeFn(typeId);
  if (fn === undefined) {
    throw new Error(`No compute function registered for widget type "${typeId}".`);
  }
  return fn({ config, db });
};
