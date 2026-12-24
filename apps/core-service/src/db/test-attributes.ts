import {
  testEntities,
  testEntityAttributes,
} from "@total-report/core-schema/schema";
import { eq } from "drizzle-orm";
import { NodePgQueryResultHKT } from "drizzle-orm/node-postgres/session";
import { PgDatabase } from "drizzle-orm/pg-core/db";
import {
  Attribute,
  AttributeDictionaryDAO,
  AttributeSuggestionQuery,
  LinkedAttributes,
  normalizeAttributes,
} from "./attributes.js";
import { db as defaultDB } from "./setup.js";

export class TestAttributesDAO {
  db: PgDatabase<NodePgQueryResultHKT, Record<string, unknown>>;
  linked: LinkedAttributes;

  constructor(
    db: PgDatabase<NodePgQueryResultHKT, Record<string, unknown>> = defaultDB,
  ) {
    this.db = db;
    this.linked = new LinkedAttributes(db, {
      table: testEntityAttributes,
      id: testEntityAttributes.id,
      ownerId: testEntityAttributes.testId,
      attributeId: testEntityAttributes.attributeId,
    });
  }

  async create(testId: string, attributes: Attribute[]): Promise<Attribute[]> {
    const normalized = normalizeAttributes(attributes);
    const attributeIds = await new AttributeDictionaryDAO(this.db).resolveIds(
      normalized,
    );
    if (attributeIds.length > 0) {
      await this.db
        .insert(testEntityAttributes)
        .values(attributeIds.map((attributeId) => ({ testId, attributeId })));
    }

    return normalized;
  }

  async replace(testId: string, attributes: Attribute[]): Promise<Attribute[]> {
    await this.db
      .delete(testEntityAttributes)
      .where(eq(testEntityAttributes.testId, testId));

    return this.create(testId, attributes);
  }

  findByTestIds(testIds: string[]): Promise<Map<string, Attribute[]>> {
    return this.linked.findByOwnerIds(testIds);
  }

  exists(attribute: Attribute) {
    return this.linked.exists(attribute, testEntities.id);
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
