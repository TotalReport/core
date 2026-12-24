import { attributes } from "@total-report/core-schema/schema";
import { and, asc, eq, exists, inArray, ne, sql } from "drizzle-orm";
import { NodePgQueryResultHKT } from "drizzle-orm/node-postgres/session";
import type { AnyPgColumn, PgTable } from "drizzle-orm/pg-core";
import { PgDatabase } from "drizzle-orm/pg-core/db";

export type Attribute = {
  key?: string;
  value: string;
};

type Database = PgDatabase<NodePgQueryResultHKT, Record<string, unknown>>;

export const toDbKey = (key: string | undefined): string => key ?? "";

const identityOf = (key: string, value: string): string => `${key}\0${value}`;

export const fromDbAttribute = (row: {
  key: string;
  value: string;
}): Attribute => {
  return row.key.length === 0
    ? { value: row.value }
    : { key: row.key, value: row.value };
};

export const normalizeAttributes = (
  attributes: Attribute[] | undefined,
): Attribute[] => {
  if (attributes === undefined) {
    return [];
  }

  const seen = new Set<string>();
  const result: Attribute[] = [];

  for (const attribute of attributes) {
    const identity = identityOf(toDbKey(attribute.key), attribute.value);
    if (seen.has(identity)) {
      continue;
    }
    seen.add(identity);
    result.push(
      attribute.key === undefined
        ? { value: attribute.value }
        : { key: attribute.key, value: attribute.value },
    );
  }

  return result;
};

export const emptyAttributeMap = (ids: string[]): Map<string, Attribute[]> => {
  const grouped = new Map<string, Attribute[]>();
  for (const id of ids) {
    grouped.set(id, []);
  }
  return grouped;
};

/** Case-insensitive prefix pattern for `LIKE`, with wildcards in `search` escaped. */
const prefixPattern = (search: string | undefined): string =>
  `${(search ?? "").toLowerCase().replace(/[\\%_]/g, (c) => `\\${c}`)}%`;

export type AttributeSuggestionQuery = {
  search?: string;
  limit: number;
};

/** Shared `core.attributes` dictionary: each distinct `(key, value)` stored once. */
export class AttributeDictionaryDAO {
  db: Database;

  constructor(db: Database) {
    this.db = db;
  }

  /** Returns dictionary ids aligned with `normalized`, inserting missing rows. */
  async resolveIds(normalized: Attribute[]): Promise<number[]> {
    if (normalized.length === 0) {
      return [];
    }

    const rows = await this.db
      .insert(attributes)
      .values(
        normalized.map((attribute) => ({
          key: toDbKey(attribute.key),
          value: attribute.value,
        })),
      )
      .onConflictDoUpdate({
        target: [attributes.key, attributes.value],
        set: { key: sql`excluded.key` },
      })
      .returning();

    const ids = new Map(
      rows.map((row) => [identityOf(row.key, row.value), row.id]),
    );
    return normalized.map((attribute) => {
      const id = ids.get(identityOf(toDbKey(attribute.key), attribute.value));
      if (id === undefined) {
        throw new Error("Attribute was not resolved to a dictionary id.");
      }
      return id;
    });
  }
}

type AttributeLink = {
  table: PgTable;
  id: AnyPgColumn;
  ownerId: AnyPgColumn;
  attributeId: AnyPgColumn;
};

/**
 * Reads attributes through one entity's link table (`launch_attributes`,
 * `test_entity_attributes`, or `test_artifact_attributes`).
 */
export class LinkedAttributes {
  db: Database;
  link: AttributeLink;

  constructor(db: Database, link: AttributeLink) {
    this.db = db;
    this.link = link;
  }

  async findByOwnerIds(ownerIds: string[]): Promise<Map<string, Attribute[]>> {
    const grouped = emptyAttributeMap(ownerIds);
    if (ownerIds.length === 0) {
      return grouped;
    }

    const rows = await this.db
      .select({
        ownerId: sql<string>`${this.link.ownerId}`,
        key: attributes.key,
        value: attributes.value,
      })
      .from(this.link.table)
      .innerJoin(attributes, eq(attributes.id, this.link.attributeId))
      .where(inArray(this.link.ownerId, ownerIds))
      .orderBy(this.link.id);

    for (const row of rows) {
      grouped.get(row.ownerId)?.push(fromDbAttribute(row));
    }

    return grouped;
  }

  /** `ownerId` is the outer query's owner id column. */
  exists(attribute: Attribute, ownerId: AnyPgColumn) {
    return exists(
      this.db
        .select({ id: this.link.id })
        .from(this.link.table)
        .innerJoin(attributes, eq(attributes.id, this.link.attributeId))
        .where(
          and(
            eq(this.link.ownerId, ownerId),
            eq(attributes.key, toDbKey(attribute.key)),
            eq(attributes.value, attribute.value),
          ),
        ),
    );
  }

  /** Distinct non-empty keys used by this entity type. */
  async findKeys({ search, limit }: AttributeSuggestionQuery): Promise<string[]> {
    const rows = await this.db
      .selectDistinct({ key: attributes.key })
      .from(attributes)
      .where(
        and(
          ne(attributes.key, ""),
          sql`lower(${attributes.key}) like ${prefixPattern(search)}`,
          this.isLinked(),
        ),
      )
      .orderBy(asc(attributes.key))
      .limit(limit);
    return rows.map((row) => row.key);
  }

  /** Distinct values for `key` (omitted for keyless tags) used by this entity type. */
  async findValues({
    key,
    search,
    limit,
  }: AttributeSuggestionQuery & { key?: string }): Promise<string[]> {
    const rows = await this.db
      .selectDistinct({ value: attributes.value })
      .from(attributes)
      .where(
        and(
          eq(attributes.key, toDbKey(key)),
          sql`lower(${attributes.value}) like ${prefixPattern(search)}`,
          this.isLinked(),
        ),
      )
      .orderBy(asc(attributes.value))
      .limit(limit);
    return rows.map((row) => row.value);
  }

  private isLinked() {
    return exists(
      this.db
        .select({ id: this.link.id })
        .from(this.link.table)
        .where(eq(this.link.attributeId, attributes.id)),
    );
  }
}
