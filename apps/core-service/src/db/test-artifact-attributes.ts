import {
  testArtifactAttributes,
  testArtifacts,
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

export class TestArtifactAttributesDAO {
  db: PgDatabase<NodePgQueryResultHKT, Record<string, unknown>>;

  constructor(
    db: PgDatabase<NodePgQueryResultHKT, Record<string, unknown>> = defaultDB,
  ) {
    this.db = db;
  }

  async create(
    artifactId: string,
    attributes: Attribute[],
  ): Promise<Attribute[]> {
    const normalized = normalizeAttributes(attributes);
    if (normalized.length > 0) {
      await this.db.insert(testArtifactAttributes).values(
        normalized.map((attribute) => ({
          artifactId,
          key: toDbKey(attribute.key),
          value: attribute.value,
        })),
      );
    }
    return normalized;
  }

  async findByArtifactIds(
    artifactIds: string[],
  ): Promise<Map<string, Attribute[]>> {
    const grouped = emptyAttributeMap(artifactIds);
    if (artifactIds.length === 0) {
      return grouped;
    }

    const rows = await this.db
      .select()
      .from(testArtifactAttributes)
      .where(inArray(testArtifactAttributes.artifactId, artifactIds))
      .orderBy(testArtifactAttributes.id);

    for (const row of rows) {
      grouped.get(row.artifactId)?.push(fromDbAttribute(row));
    }

    return grouped;
  }

  exists(attribute: Attribute) {
    return exists(
      this.db
        .select({ id: testArtifactAttributes.id })
        .from(testArtifactAttributes)
        .where(
          and(
            eq(testArtifactAttributes.artifactId, testArtifacts.id),
            eq(testArtifactAttributes.key, toDbKey(attribute.key)),
            eq(testArtifactAttributes.value, attribute.value),
          ),
        ),
    );
  }
}
