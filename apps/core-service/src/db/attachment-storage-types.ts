import { attachmentStorageTypes } from "@total-report/core-schema/schema";
import { eq } from "drizzle-orm";
import { NodePgQueryResultHKT } from "drizzle-orm/node-postgres/session";
import { PgDatabase } from "drizzle-orm/pg-core/db";
import { db as defaultDB } from "./setup.js";

export type AttachmentStorageTypeEntity = {
  id: string;
  title: string;
  settingsSchema: Record<string, unknown>;
  createdTimestamp: Date;
};

export class AttachmentStorageTypesDAO {
  db: PgDatabase<NodePgQueryResultHKT, Record<string, unknown>>;

  constructor(
    db: PgDatabase<NodePgQueryResultHKT, Record<string, unknown>> = defaultDB,
  ) {
    this.db = db;
  }

  async findAll(): Promise<AttachmentStorageTypeEntity[]> {
    const rows = await this.db
      .select()
      .from(attachmentStorageTypes)
      .orderBy(attachmentStorageTypes.id);
    return rows.map(toEntity);
  }

  async findById(
    id: string,
  ): Promise<AttachmentStorageTypeEntity | undefined> {
    const rows = await this.db
      .select()
      .from(attachmentStorageTypes)
      .where(eq(attachmentStorageTypes.id, id))
      .limit(1);
    const row = rows[0];
    return row === undefined ? undefined : toEntity(row);
  }
}

const toEntity = (row: {
  id: string;
  title: string;
  settingsSchema: Record<string, unknown>;
  createdTimestamp: Date;
}): AttachmentStorageTypeEntity => ({
  id: row.id,
  title: row.title,
  settingsSchema: row.settingsSchema,
  createdTimestamp: row.createdTimestamp,
});
