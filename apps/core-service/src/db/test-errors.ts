import { auditFields, creationAudit, updateAudit, type AuditFields } from "./audit.js";
import {
  testEntities,
  testEntitySteps,
  testErrors,
} from "@total-report/core-schema/schema";
import { and, asc, eq } from "drizzle-orm";
import { NodePgQueryResultHKT } from "drizzle-orm/node-postgres/session";
import { PgDatabase } from "drizzle-orm/pg-core/db";
import {
  ConflictError,
  NotFoundError,
  ValidationError,
} from "../errors/errors.js";
import { assertUuidV7 } from "../utils/uuid-v7.js";
import { db as defaultDB } from "./setup.js";

export type TestErrorEntity = AuditFields & {
  id: string;
  testId: string;
  stepId: string | null;
  name: string;
  message: string;
  createdTimestamp: Date;
};

export class TestErrorsDAO {
  db: PgDatabase<NodePgQueryResultHKT, Record<string, unknown>>;

  constructor(
    db: PgDatabase<NodePgQueryResultHKT, Record<string, unknown>> = defaultDB,
  ) {
    this.db = db;
  }

  async create(args: CreateTestError, userId: number): Promise<TestErrorEntity> {
    assertUuidV7(args.id);

    return await this.db.transaction(async (tx) => {
      const test = await tx
        .select({ id: testEntities.id })
        .from(testEntities)
        .where(eq(testEntities.id, args.testId))
        .then((rows) => rows[0]);
      if (test === undefined) {
        throw new NotFoundError(`Test with id ${args.testId} is not found.`);
      }

      if (args.stepId != null) {
        const step = await tx
          .select({
            id: testEntitySteps.id,
            testId: testEntitySteps.testId,
          })
          .from(testEntitySteps)
          .where(eq(testEntitySteps.id, args.stepId))
          .then((rows) => rows[0]);
        if (step === undefined) {
          throw new NotFoundError(
            `Test step with id ${args.stepId} is not found.`,
          );
        }
        if (step.testId !== args.testId) {
          throw new ValidationError(
            `Test step ${args.stepId} does not belong to test ${args.testId}.`,
          );
        }
      }

      try {
        const inserted = await tx
          .insert(testErrors)
          .values({
            id: args.id,
            testId: args.testId,
            stepId: args.stepId,
            name: args.name,
            message: args.message,
            ...creationAudit(userId),
            createdTimestamp: args.createdTimestamp,
          })
          .returning();
        return inserted[0]!;
      } catch (error) {
        if (isUniqueViolation(error)) {
          throw new ConflictError(`Error with id ${args.id} already exists.`);
        }
        throw error;
      }
    });
  }

  async find(params: FindTestErrors): Promise<TestErrorEntity[]> {
    if (params.testId === undefined && params.stepId === undefined) {
      throw new ValidationError("testId or stepId is required.");
    }
    const filters = [];
    if (params.testId !== undefined) {
      filters.push(eq(testErrors.testId, params.testId));
    }
    if (params.stepId !== undefined) {
      filters.push(eq(testErrors.stepId, params.stepId));
    }
    return await this.db
      .select()
      .from(testErrors)
      .where(and(...filters))
      .orderBy(asc(testErrors.createdTimestamp), asc(testErrors.id));
  }

  async findById(id: string): Promise<TestErrorEntity | undefined> {
    return await this.db
      .select()
      .from(testErrors)
      .where(eq(testErrors.id, id))
      .then((rows) => rows[0]);
  }

  async deleteById(id: string): Promise<boolean> {
    const deleted = await this.db
      .delete(testErrors)
      .where(eq(testErrors.id, id))
      .returning({ id: testErrors.id });
    return deleted.length > 0;
  }
}

type CreateTestError = {
  id: string;
  testId: string;
  stepId: string | null;
  name: string;
  message: string;
  createdTimestamp: Date;
};

type FindTestErrors = {
  testId?: string;
  stepId?: string;
};

const isUniqueViolation = (error: unknown): boolean => {
  if (typeof error !== "object" || error === null) {
    return false;
  }
  const code = (error as { code?: string }).code;
  if (code === "23505") {
    return true;
  }
  const cause = (error as { cause?: { code?: string } }).cause;
  return cause?.code === "23505";
};
