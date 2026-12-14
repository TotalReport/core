import {
  testEntities,
  testEntityAttributes,
} from "@total-report/core-schema/schema";
import { and, eq, exists, inArray } from "drizzle-orm";
import { NodePgQueryResultHKT } from "drizzle-orm/node-postgres/session";
import { PgDatabase } from "drizzle-orm/pg-core/db";
import {
  Attribute,
  emptyAttributeMap,
  fromDbAttribute,
  normalizeAttributes,
  toDbKey,
} from "./attributes.js";
import { db as defaultDB } from "./setup.js";

export class TestAttributesDAO {
  db: PgDatabase<NodePgQueryResultHKT, Record<string, unknown>>;

  constructor(
    db: PgDatabase<NodePgQueryResultHKT, Record<string, unknown>> = defaultDB,
  ) {
    this.db = db;
  }

  async create(testId: string, attributes: Attribute[]): Promise<Attribute[]> {
    const normalized = normalizeAttributes(attributes);
    if (normalized.length > 0) {
      await this.db.insert(testEntityAttributes).values(
        normalized.map((attribute) => ({
          testId,
          key: toDbKey(attribute.key),
          value: attribute.value,
        })),
      );
    }

    return normalized;
  }

  async replace(testId: string, attributes: Attribute[]): Promise<Attribute[]> {
    await this.db
      .delete(testEntityAttributes)
      .where(eq(testEntityAttributes.testId, testId));

    return this.create(testId, attributes);
  }

  async findByTestIds(testIds: string[]): Promise<Map<string, Attribute[]>> {
    const grouped = emptyAttributeMap(testIds);
    if (testIds.length === 0) {
      return grouped;
    }

    const rows = await this.db
      .select()
      .from(testEntityAttributes)
      .where(inArray(testEntityAttributes.testId, testIds))
      .orderBy(testEntityAttributes.id);

    for (const row of rows) {
      grouped.get(row.testId)?.push(fromDbAttribute(row));
    }

    return grouped;
  }

  exists(attribute: Attribute) {
    return exists(
      this.db
        .select({ id: testEntityAttributes.id })
        .from(testEntityAttributes)
        .where(
          and(
            eq(testEntityAttributes.testId, testEntities.id),
            eq(testEntityAttributes.key, toDbKey(attribute.key)),
            eq(testEntityAttributes.value, attribute.value),
          ),
        ),
    );
  }
}
