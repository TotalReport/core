import { auditFields, creationAudit, updateAudit, type AuditFields } from "./audit.js";
import { artifactTypes, testArtifacts } from "@total-report/core-schema/schema";
import { count, eq } from "drizzle-orm";
import { NodePgQueryResultHKT } from "drizzle-orm/node-postgres";
import { PgDatabase } from "drizzle-orm/pg-core";
import { validateArtifactTypeSchema } from "../validations/artifact-schema.js";
import { db as defaultDB } from "./setup.js";

export type ArtifactTypeRecord = AuditFields & {
  id: string;
  title: string;
  schema: Record<string, unknown>;
  createdTimestamp: Date;
};

type ArtifactTypeRow = typeof artifactTypes.$inferSelect;

export class ArtifactTypesDAO {
  db: PgDatabase<NodePgQueryResultHKT, Record<string, unknown>>;

  constructor(
    db: PgDatabase<NodePgQueryResultHKT, Record<string, unknown>> = defaultDB,
  ) {
    this.db = db;
  }

  async find(): Promise<ArtifactTypeRecord[]> {
    const rows = await this.db
      .select()
      .from(artifactTypes)
      .orderBy(artifactTypes.title, artifactTypes.id);
    return rows.map(toRecord);
  }

  async findById(id: string): Promise<ArtifactTypeRecord | undefined> {
    const rows = await this.db
      .select()
      .from(artifactTypes)
      .where(eq(artifactTypes.id, id));
    const row = rows[0];
    return row === undefined ? undefined : toRecord(row);
  }

  async create(args: {
    id: string;
    title: string;
    schema: Record<string, unknown>;
  }, userId: number): Promise<ArtifactTypeRecord> {
    validateArtifactTypeSchema(args.schema);
    const createdTimestamp = new Date();
    const rows = await this.db
      .insert(artifactTypes)
      .values({
        id: args.id,
        title: args.title,
        schema: args.schema,
        ...creationAudit(userId, createdTimestamp),
      })
      .returning();
    return toRecord(rows[0]!);
  }

  async updateTitle(
    id: string,
    title: string,
    userId: number,
  ): Promise<ArtifactTypeRecord | undefined> {
    const rows = await this.db
      .update(artifactTypes)
      .set({ title, ...updateAudit(userId) })
      .where(eq(artifactTypes.id, id))
      .returning();
    const row = rows[0];
    return row === undefined ? undefined : toRecord(row);
  }

  async deleteById(id: string): Promise<void> {
    await this.db.delete(artifactTypes).where(eq(artifactTypes.id, id));
  }

  async countArtifacts(id: string): Promise<number> {
    const rows = await this.db
      .select({ value: count() })
      .from(testArtifacts)
      .where(eq(testArtifacts.typeId, id));
    return rows[0]?.value ?? 0;
  }
}

const toRecord = (row: ArtifactTypeRow): ArtifactTypeRecord => ({
  id: row.id,
  title: row.title,
  schema: row.schema,
  ...auditFields(row),
});
