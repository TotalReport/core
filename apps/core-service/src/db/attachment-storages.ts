import { auditFields, creationAudit, updateAudit, type AuditFields } from "./audit.js";
import {
  attachmentStorages,
  testAttachments,
} from "@total-report/core-schema/schema";
import { asc, count, eq } from "drizzle-orm";
import { NodePgQueryResultHKT } from "drizzle-orm/node-postgres/session";
import { PgDatabase } from "drizzle-orm/pg-core/db";
import {
  ConflictError,
  ValidationError,
} from "../errors/errors.js";
import { hasStorageDriver } from "../storage/registry.js";
import { validateStorageSettings } from "../validations/storage-settings.js";
import { AttachmentStorageTypesDAO } from "./attachment-storage-types.js";
import { db as defaultDB } from "./setup.js";

export type AttachmentStorageEntity = AuditFields<number | null> & {
  id: string;
  typeId: string;
  settings: Record<string, unknown>;
  maxUploadBytes: number;
  enabled: boolean;
  priority: number;
  skipOnError: boolean;
  updatedTimestamp: Date;
};

export class AttachmentStoragesDAO {
  db: PgDatabase<NodePgQueryResultHKT, Record<string, unknown>>;

  constructor(
    db: PgDatabase<NodePgQueryResultHKT, Record<string, unknown>> = defaultDB,
  ) {
    this.db = db;
  }

  async findAll(): Promise<AttachmentStorageEntity[]> {
    const rows = await this.db
      .select()
      .from(attachmentStorages)
      .orderBy(asc(attachmentStorages.priority), asc(attachmentStorages.id));
    return rows.map(toEntity);
  }

  async findById(id: string): Promise<AttachmentStorageEntity | undefined> {
    const rows = await this.db
      .select()
      .from(attachmentStorages)
      .where(eq(attachmentStorages.id, id))
      .limit(1);
    const row = rows[0];
    return row === undefined ? undefined : toEntity(row);
  }

  async findWriteCandidates(): Promise<AttachmentStorageEntity[]> {
    const rows = await this.db
      .select()
      .from(attachmentStorages)
      .where(eq(attachmentStorages.enabled, true))
      .orderBy(asc(attachmentStorages.priority), asc(attachmentStorages.id));
    return rows.map(toEntity);
  }

  async create(args: CreateAttachmentStorage, userId: number): Promise<AttachmentStorageEntity> {
    await this.assertValidConfig(args.typeId, args.settings);

    try {
      const inserted = await this.db
        .insert(attachmentStorages)
        .values({
          id: args.id,
          typeId: args.typeId,
          settings: args.settings,
          maxUploadBytes: args.maxUploadBytes,
          enabled: args.enabled,
          priority: args.priority,
          skipOnError: args.skipOnError,
          ...creationAudit(userId),
        })
        .returning();
      return toEntity(inserted[0]!);
    } catch (error) {
      if (isUniqueViolation(error)) {
        throw new ConflictError(
          `Attachment storage with id ${args.id} already exists.`,
        );
      }
      throw error;
    }
  }

  async update(
    id: string,
    args: PatchAttachmentStorage,
    userId: number,
  ): Promise<AttachmentStorageEntity | undefined> {
    const existing = await this.findById(id);
    if (existing === undefined) {
      return undefined;
    }

    if (Object.values(args).every((value) => value === undefined)) {
      return existing;
    }

    const settings = args.settings ?? existing.settings;
    const typeId = existing.typeId;
    if (args.settings !== undefined) {
      await this.assertValidConfig(typeId, settings);
    }

    const updated = await this.db
      .update(attachmentStorages)
      .set({
        settings,
        maxUploadBytes: args.maxUploadBytes ?? existing.maxUploadBytes,
        enabled: args.enabled ?? existing.enabled,
        priority: args.priority ?? existing.priority,
        skipOnError: args.skipOnError ?? existing.skipOnError,
        ...updateAudit(userId),
      })
      .where(eq(attachmentStorages.id, id))
      .returning();

    return updated[0] === undefined ? undefined : toEntity(updated[0]);
  }

  async deleteById(id: string): Promise<boolean> {
    const existing = await this.findById(id);
    if (existing === undefined) {
      return false;
    }

    const usageRows = await this.db
      .select({ value: count() })
      .from(testAttachments)
      .where(eq(testAttachments.storageId, id));
    const usage = usageRows[0]?.value ?? 0;

    if (usage > 0) {
      throw new ValidationError(
        `Attachment storage "${id}" is still referenced by attachments. Disable it instead.`,
      );
    }

    await this.db
      .delete(attachmentStorages)
      .where(eq(attachmentStorages.id, id));
    return true;
  }

  private async assertValidConfig(
    typeId: string,
    settings: Record<string, unknown>,
  ): Promise<void> {
    if (!hasStorageDriver(typeId)) {
      throw new ValidationError(
        `No storage driver registered for type "${typeId}".`,
      );
    }
    const type = await new AttachmentStorageTypesDAO(this.db).findById(typeId);
    if (type === undefined) {
      throw new ValidationError(
        `Attachment storage type with id ${typeId} is not found.`,
      );
    }
    validateStorageSettings(type.settingsSchema, settings);
  }
}

const toEntity = (row: {
  id: string;
  typeId: string;
  settings: Record<string, unknown>;
  maxUploadBytes: number;
  enabled: boolean;
  priority: number;
  skipOnError: boolean;
  createdTimestamp: Date;
  updatedTimestamp: Date;
  createdByUserId: number | null;
  updatedByUserId: number | null;
}): AttachmentStorageEntity => ({
  id: row.id,
  typeId: row.typeId,
  settings: row.settings,
  maxUploadBytes: row.maxUploadBytes,
  enabled: row.enabled,
  priority: row.priority,
  skipOnError: row.skipOnError,
  ...auditFields<number | null>(row),
});

const isUniqueViolation = (error: unknown): boolean =>
  typeof error === "object" &&
  error !== null &&
  "code" in error &&
  (error as { code?: string }).code === "23505";

export type CreateAttachmentStorage = {
  id: string;
  typeId: string;
  settings: Record<string, unknown>;
  maxUploadBytes: number;
  enabled: boolean;
  priority: number;
  skipOnError: boolean;
};

export type PatchAttachmentStorage = {
  settings?: Record<string, unknown>;
  maxUploadBytes?: number;
  enabled?: boolean;
  priority?: number;
  skipOnError?: boolean;
};
