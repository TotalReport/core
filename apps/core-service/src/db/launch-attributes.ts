import { launchAttributes, launches } from "@total-report/core-schema/schema";
import { eq } from "drizzle-orm";
import { NodePgQueryResultHKT } from "drizzle-orm/node-postgres/session";
import type { AnyPgColumn } from "drizzle-orm/pg-core";
import { PgDatabase } from "drizzle-orm/pg-core/db";
import {
  Attribute,
  AttributeDictionaryDAO,
  AttributeSuggestionQuery,
  LinkedAttributes,
  normalizeAttributes,
} from "./attributes.js";
import { db as defaultDB } from "./setup.js";

export class LaunchAttributesDAO {
  db: PgDatabase<NodePgQueryResultHKT, Record<string, unknown>>;
  linked: LinkedAttributes;

  constructor(
    db: PgDatabase<NodePgQueryResultHKT, Record<string, unknown>> = defaultDB,
  ) {
    this.db = db;
    this.linked = new LinkedAttributes(db, {
      table: launchAttributes,
      id: launchAttributes.id,
      ownerId: launchAttributes.launchId,
      attributeId: launchAttributes.attributeId,
    });
  }

  async create(
    launchId: string,
    attributes: Attribute[],
  ): Promise<Attribute[]> {
    const normalized = normalizeAttributes(attributes);
    const attributeIds = await new AttributeDictionaryDAO(this.db).resolveIds(
      normalized,
    );
    if (attributeIds.length > 0) {
      await this.db
        .insert(launchAttributes)
        .values(attributeIds.map((attributeId) => ({ launchId, attributeId })));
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

  findByLaunchIds(launchIds: string[]): Promise<Map<string, Attribute[]>> {
    return this.linked.findByOwnerIds(launchIds);
  }

  /** `launchId` is the outer query's launch id column (e.g. a test's launch). */
  exists(attribute: Attribute, launchId: AnyPgColumn = launches.id) {
    return this.linked.exists(attribute, launchId);
  }

  findKeys(query: AttributeSuggestionQuery): Promise<string[]> {
    return this.linked.findKeys(query);
  }

  findValues(
    query: AttributeSuggestionQuery & { key?: string },
  ): Promise<string[]> {
    return this.linked.findValues(query);
  }
}
