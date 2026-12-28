import { auditFields, creationAudit, updateAudit, type AuditFields } from "./audit.js";
import {
  testAttachments,
  testEntities,
} from "@total-report/core-schema/schema";
import { and, count, desc, eq, inArray } from "drizzle-orm";
import { NodePgQueryResultHKT } from "drizzle-orm/node-postgres/session";
import { PgDatabase } from "drizzle-orm/pg-core/db";
import { Paginated } from "../db-common/types.js";
import {
  ConflictError,
  TestNotFoundError,
  ValidationError,
} from "../errors/errors.js";
import { createBlobStore } from "../storage/registry.js";
import { writeAttachmentBlob } from "../storage/write-selector.js";
import { assertUuidV7 } from "../utils/uuid-v7.js";
import { AttachmentStoragesDAO } from "./attachment-storages.js";
import { db as defaultDB } from "./setup.js";

export type TestAttachmentEntity = AuditFields & {
  id: string;
  testId: string;
  launchId: string;
  testCaseId: string;
  testStartedTimestamp: Date;
  name: string;
  contentType: string;
  sizeBytes: number;
  storageId: string;
  storageKey: string;
  createdTimestamp: Date;
  createdByUserId: number;
  updatedTimestamp: Date;
  updatedByUserId: number;
};

export type AttachmentBlobRef = {
  storageId: string;
  storageKey: string;
  typeId: string;
  settings: Record<string, unknown>;
};

export class TestAttachmentsDAO {
  db: PgDatabase<NodePgQueryResultHKT, Record<string, unknown>>;

  constructor(
    db: PgDatabase<NodePgQueryResultHKT, Record<string, unknown>> = defaultDB,
  ) {
    this.db = db;
  }

  async create(args: CreateTestAttachment, userId: number): Promise<TestAttachmentEntity> {
    assertUuidV7(args.id);

    if (args.sizeBytes <= 0) {
      throw new ValidationError("Attachment file must not be empty.");
    }
    if (args.name.trim().length === 0) {
      throw new ValidationError("Attachment name must not be empty.");
    }

    const tests = await this.db
      .select({
        id: testEntities.id,
        launchId: testEntities.launchId,
        testCaseId: testEntities.testCaseId,
        startedTimestamp: testEntities.startedTimestamp,
      })
      .from(testEntities)
      .where(eq(testEntities.id, args.testId));

    const test = tests[0];
    if (test === undefined) {
      throw new TestNotFoundError(args.testId);
    }

    const existing = await this.findById(args.id);
    if (existing !== undefined) {
      throw new ConflictError(
        `Attachment with id ${args.id} already exists.`,
      );
    }

    const candidates = await new AttachmentStoragesDAO(
      this.db,
    ).findWriteCandidates();

    const written = await writeAttachmentBlob({
      attachmentId: args.id,
      contentType: args.contentType,
      contentLength: args.sizeBytes,
      filePath: args.tempFilePath,
      candidates,
    });

    try {
      const now = new Date();
      const inserted = await this.db
        .insert(testAttachments)
        .values({
          id: args.id,
          testId: args.testId,
          name: args.name,
          contentType: args.contentType,
          sizeBytes: args.sizeBytes,
          storageId: written.storageId,
          storageKey: written.storageKey,
          ...creationAudit(userId, now),
        })
        .returning();

      const row = inserted[0]!;
      return {
        id: row.id,
        testId: row.testId,
        launchId: test.launchId,
        testCaseId: test.testCaseId,
        testStartedTimestamp: test.startedTimestamp,
        name: row.name,
        contentType: row.contentType,
        sizeBytes: row.sizeBytes,
        storageId: row.storageId,
        storageKey: row.storageKey,
        ...auditFields(row),
      };
    } catch (error) {
      await bestEffortDeleteBlob(written.storageId, written.storageKey);
      if (isUniqueViolation(error)) {
        throw new ConflictError(
          `Attachment with id ${args.id} already exists.`,
        );
      }
      throw error;
    }
  }

  async findById(id: string): Promise<TestAttachmentEntity | undefined> {
    const rows = await this.db
      .select({
        id: testAttachments.id,
        testId: testAttachments.testId,
        name: testAttachments.name,
        contentType: testAttachments.contentType,
        sizeBytes: testAttachments.sizeBytes,
        storageId: testAttachments.storageId,
        storageKey: testAttachments.storageKey,
        createdTimestamp: testAttachments.createdTimestamp,
        createdByUserId: testAttachments.createdByUserId,
        updatedTimestamp: testAttachments.updatedTimestamp,
        updatedByUserId: testAttachments.updatedByUserId,
        launchId: testEntities.launchId,
        testCaseId: testEntities.testCaseId,
        testStartedTimestamp: testEntities.startedTimestamp,
      })
      .from(testAttachments)
      .innerJoin(testEntities, eq(testAttachments.testId, testEntities.id))
      .where(eq(testAttachments.id, id))
      .limit(1);

    const row = rows[0];
    return row === undefined ? undefined : toEntity(row);
  }

  async find(args: {
    limit: number;
    offset: number;
    testId?: string;
  }): Promise<Paginated<TestAttachmentEntity>> {
    const filters = [];
    if (args.testId !== undefined) {
      filters.push(eq(testAttachments.testId, args.testId));
    }
    const where = filters.length > 0 ? and(...filters) : undefined;

    const [totalRow] = await this.db
      .select({ value: count() })
      .from(testAttachments)
      .where(where);

    const rows = await this.db
      .select({
        id: testAttachments.id,
        testId: testAttachments.testId,
        name: testAttachments.name,
        contentType: testAttachments.contentType,
        sizeBytes: testAttachments.sizeBytes,
        storageId: testAttachments.storageId,
        storageKey: testAttachments.storageKey,
        createdTimestamp: testAttachments.createdTimestamp,
        createdByUserId: testAttachments.createdByUserId,
        updatedTimestamp: testAttachments.updatedTimestamp,
        updatedByUserId: testAttachments.updatedByUserId,
        launchId: testEntities.launchId,
        testCaseId: testEntities.testCaseId,
        testStartedTimestamp: testEntities.startedTimestamp,
      })
      .from(testAttachments)
      .innerJoin(testEntities, eq(testAttachments.testId, testEntities.id))
      .where(where)
      .orderBy(desc(testAttachments.createdTimestamp))
      .limit(args.limit)
      .offset(args.offset);

    return {
      items: rows.map(toEntity),
      pagination: {
        total: totalRow?.value ?? 0,
        limit: args.limit,
        offset: args.offset,
      },
    };
  }

  async deleteById(id: string): Promise<boolean> {
    const entity = await this.findById(id);
    if (entity === undefined) {
      return false;
    }

    await this.db.delete(testAttachments).where(eq(testAttachments.id, id));
    await bestEffortDeleteBlob(entity.storageId, entity.storageKey);
    return true;
  }

  async listBlobRefsForTestIds(
    testIds: string[],
  ): Promise<AttachmentBlobRef[]> {
    if (testIds.length === 0) {
      return [];
    }

    const rows = await this.db
      .select({
        storageId: testAttachments.storageId,
        storageKey: testAttachments.storageKey,
      })
      .from(testAttachments)
      .where(inArray(testAttachments.testId, testIds));

    return enrichBlobRefs(rows);
  }

  async listBlobRefsForLaunchId(
    launchId: string,
  ): Promise<AttachmentBlobRef[]> {
    const rows = await this.db
      .select({
        storageId: testAttachments.storageId,
        storageKey: testAttachments.storageKey,
      })
      .from(testAttachments)
      .innerJoin(testEntities, eq(testAttachments.testId, testEntities.id))
      .where(eq(testEntities.launchId, launchId));

    return enrichBlobRefs(rows);
  }
}

const enrichBlobRefs = async (
  rows: { storageId: string; storageKey: string }[],
): Promise<AttachmentBlobRef[]> => {
  const storagesDao = new AttachmentStoragesDAO();
  const refs: AttachmentBlobRef[] = [];
  for (const row of rows) {
    const storage = await storagesDao.findById(row.storageId);
    if (storage === undefined) {
      continue;
    }
    refs.push({
      storageId: row.storageId,
      storageKey: row.storageKey,
      typeId: storage.typeId,
      settings: storage.settings,
    });
  }
  return refs;
};

export const deleteAttachmentBlobs = async (
  refs: AttachmentBlobRef[],
): Promise<void> => {
  for (const ref of refs) {
    try {
      const store = createBlobStore(ref.typeId, ref.settings);
      await store.delete(ref.storageKey);
    } catch (error) {
      console.error(
        `Failed to delete attachment blob ${ref.storageId}/${ref.storageKey}:`,
        error,
      );
    }
  }
};

const bestEffortDeleteBlob = async (
  storageId: string,
  storageKey: string,
): Promise<void> => {
  const storage = await new AttachmentStoragesDAO().findById(storageId);
  if (storage === undefined) {
    return;
  }
  await deleteAttachmentBlobs([
    {
      storageId,
      storageKey,
      typeId: storage.typeId,
      settings: storage.settings,
    },
  ]);
};

const toEntity = (row: {
  id: string;
  testId: string;
  launchId: string;
  testCaseId: string;
  testStartedTimestamp: Date;
  name: string;
  contentType: string;
  sizeBytes: number;
  storageId: string;
  storageKey: string;
  createdTimestamp: Date;
  createdByUserId: number;
  updatedTimestamp: Date;
  updatedByUserId: number;
}): TestAttachmentEntity => ({
  id: row.id,
  testId: row.testId,
  launchId: row.launchId,
  testCaseId: row.testCaseId,
  testStartedTimestamp: row.testStartedTimestamp,
  name: row.name,
  contentType: row.contentType,
  sizeBytes: row.sizeBytes,
  storageId: row.storageId,
  storageKey: row.storageKey,
  ...auditFields(row),
});

const isUniqueViolation = (error: unknown): boolean =>
  typeof error === "object" &&
  error !== null &&
  "code" in error &&
  (error as { code?: string }).code === "23505";

export type CreateTestAttachment = {
  id: string;
  testId: string;
  name: string;
  contentType: string;
  sizeBytes: number;
  tempFilePath: string;
};
