import { launchAttributes, launches } from "@total-report/core-schema/schema";
import { and, eq, exists, inArray } from "drizzle-orm";
import { NodePgQueryResultHKT } from "drizzle-orm/node-postgres/session";
import type { AnyPgColumn } from "drizzle-orm/pg-core";
import { PgDatabase } from "drizzle-orm/pg-core/db";
import {
  Attribute,
  emptyAttributeMap,
  fromDbAttribute,
  normalizeAttributes,
  toDbKey,
} from "./attributes.js";
import { db as defaultDB } from "./setup.js";

export class LaunchAttributesDAO {
  db: PgDatabase<NodePgQueryResultHKT, Record<string, unknown>>;

  constructor(
    db: PgDatabase<NodePgQueryResultHKT, Record<string, unknown>> = defaultDB,
  ) {
    this.db = db;
  }

  async create(
    launchId: string,
    attributes: Attribute[],
  ): Promise<Attribute[]> {
    const normalized = normalizeAttributes(attributes);
    if (normalized.length > 0) {
      await this.db.insert(launchAttributes).values(
        normalized.map((attribute) => ({
          launchId,
          key: toDbKey(attribute.key),
          value: attribute.value,
        })),
      );
    }

    return normalized;
  }

  async replace(
    launchId: string,
    attributes: Attribute[],
  ): Promise<Attribute[]> {
    await this.db
      .delete(launchAttributes)
      .where(eq(launchAttributes.launchId, launchId));

    return this.create(launchId, attributes);
  }

  async findByLaunchIds(
    launchIds: string[],
  ): Promise<Map<string, Attribute[]>> {
    const grouped = emptyAttributeMap(launchIds);
    if (launchIds.length === 0) {
      return grouped;
    }

    const rows = await this.db
      .select()
      .from(launchAttributes)
      .where(inArray(launchAttributes.launchId, launchIds))
      .orderBy(launchAttributes.id);

    for (const row of rows) {
      grouped.get(row.launchId)?.push(fromDbAttribute(row));
    }

    return grouped;
  }

  /** `launchId` is the outer query's launch id column (e.g. a test's launch). */
  exists(attribute: Attribute, launchId: AnyPgColumn = launches.id) {
    return exists(
      this.db
        .select({ id: launchAttributes.id })
        .from(launchAttributes)
        .where(
          and(
            eq(launchAttributes.launchId, launchId),
            eq(launchAttributes.key, toDbKey(attribute.key)),
            eq(launchAttributes.value, attribute.value),
          ),
        ),
    );
  }
}
