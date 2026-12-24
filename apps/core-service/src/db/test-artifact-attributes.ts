import {
  testArtifactAttributes,
  testArtifacts,
} from "@total-report/core-schema/schema";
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

export class TestArtifactAttributesDAO {
  db: PgDatabase<NodePgQueryResultHKT, Record<string, unknown>>;
  linked: LinkedAttributes;

  constructor(
    db: PgDatabase<NodePgQueryResultHKT, Record<string, unknown>> = defaultDB,
  ) {
    this.db = db;
    this.linked = new LinkedAttributes(db, {
      table: testArtifactAttributes,
      id: testArtifactAttributes.id,
      ownerId: testArtifactAttributes.artifactId,
      attributeId: testArtifactAttributes.attributeId,
    });
  }

  async create(
    artifactId: string,
    attributes: Attribute[],
  ): Promise<Attribute[]> {
    const normalized = normalizeAttributes(attributes);
    const attributeIds = await new AttributeDictionaryDAO(this.db).resolveIds(
      normalized,
    );
    if (attributeIds.length > 0) {
      await this.db
        .insert(testArtifactAttributes)
        .values(
          attributeIds.map((attributeId) => ({ artifactId, attributeId })),
        );
    }
    return normalized;
  }

  findByArtifactIds(
    artifactIds: string[],
  ): Promise<Map<string, Attribute[]>> {
    return this.linked.findByOwnerIds(artifactIds);
  }

  exists(attribute: Attribute) {
    return this.linked.exists(attribute, testArtifacts.id);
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
