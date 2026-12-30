import { auditFields, creationAudit, updateAudit, type AuditFields } from "./audit.js";
import {
  testEntitySteps,
} from "@total-report/core-schema/schema";
import { eq } from "drizzle-orm";
import { NodePgQueryResultHKT } from "drizzle-orm/node-postgres/session";
import { PgDatabase } from "drizzle-orm/pg-core/db";
import { db as defaultDB } from "../db/setup.js";
import { TestStepNotFoundError } from "../errors/errors.js";
import { assertUuidV7 } from "../utils/uuid-v7.js";
import {
  validateTimestampsAndSuccess,
  validateTitle,
} from "../validations/validations.js";

export class TestStepsDAO {  
  db: PgDatabase<NodePgQueryResultHKT, Record<string, unknown>>;

  constructor(
    db: PgDatabase<NodePgQueryResultHKT, Record<string, unknown>> = defaultDB
  ) {
    this.db = db;
  }

  /**
   * Creates a test step.
   *
   * @param args The fields of the test step to create.
   * @returns The created test step.
   */
  async create(args: CreateTestStep, userId: number): Promise<TestStepEntity> {
    assertUuidV7(args.id);
    validate(args);

    const testStepsRow = (
      await this.db.insert(testEntitySteps).values({ ...args, ...creationAudit(userId) }).returning()
    ).at(0)!;

    return {
      ...testStepsRow,
      startedTimestamp: testStepsRow.startedTimestamp ?? undefined,
      finishedTimestamp: testStepsRow.finishedTimestamp ?? undefined,
      isSuccessful: testStepsRow.isSuccessful ?? undefined,
      thread: testStepsRow.thread ?? undefined,
      process: testStepsRow.process ?? undefined,
    };
  }

  /**
   * Finds a test step by its ID.
   *
   * @param id The ID of the test step to find.
   * @returns The test step.
   */
  async findById(id: string): Promise<TestStepEntity | undefined> {
    const row = await this.db
      .select()
      .from(testEntitySteps)
      .where(eq(testEntitySteps.id, id))
      .then((rows) => rows[0]);

    if (row == undefined) {
      return undefined;
    }

    return convertRowToEntity(row);
  }

  /**
   * Finds all test steps for a test.
   *
   * @param testId The ID of the test to find steps for.
   * @returns The test steps.
   */
  async findByTestId(testId: string): Promise<TestStepEntity[]> {
    return await this.db
      .select()
      .from(testEntitySteps)
      .where(eq(testEntitySteps.testId, testId))
      .orderBy(testEntitySteps.startedTimestamp, testEntitySteps.finishedTimestamp)
      .then((rows) => rows.map(convertRowToEntity));
  }

  /**
   * Updates a test step.
   *
   * @param args The fields to update.
   * @returns The updated test step.
   */
  async patch(args: PatchTestStep, userId: number): Promise<TestStepEntity> {
    return await this.db.transaction(async (tx) => {
      const row = await tx
        .select()
        .from(testEntitySteps)
        .where(eq(testEntitySteps.id, args.id))
        .then((rows) => rows[0]);

      if (row == undefined) {
        throw new TestStepNotFoundError(args.id);
      }

      const patch = takeUpdateableFields(args);

      validate(applyPatch({ row, patch }));

      if (Object.values(patch).some((value) => value !== undefined)) {
        await tx
          .update(testEntitySteps)
          .set({ ...patch, ...updateAudit(userId) })
          .where(eq(testEntitySteps.id, args.id));
      }

      return (await new TestStepsDAO(tx).findById(args.id))!;
    });
  }

  /**
   * Deletes all test steps for a test.
   *
   * @param testId The ID of the test to delete steps for.
   */
  async deleteByTestId(testId: string): Promise<void> {
    await this.db
      .delete(testEntitySteps)
      .where(eq(testEntitySteps.testId, testId));
  }

  /**
   * Deletes a test step by its ID.
   *
   * @param id The ID of the test step to delete.
   */
  async deleteById(id: string): Promise<void> {
    await this.db
      .delete(testEntitySteps)
      .where(eq(testEntitySteps.id, id));
  }
}

export type CreateTestStep = {
  id: string;
  testId: string;
  name: string;
  startedTimestamp: Date;
  finishedTimestamp: Date | undefined;
  isSuccessful: boolean | undefined;
  thread: string | undefined;
  process: string | undefined;
};

export type PatchTestStep = {
  id: string;
  name: string | undefined;
  startedTimestamp: Date | undefined;
  finishedTimestamp: Date | null | undefined;
  isSuccessful: boolean | null | undefined;
  thread: string | null | undefined;
  process: string | null | undefined;
};

export type TestStepEntity = ReplaceNullWithUndefined<TestStepsRow>;

const takeUpdateableFields = (args: PatchTestStep): UpdateableFields => {
  return {
    name: args.name,
    startedTimestamp: args.startedTimestamp,
    finishedTimestamp: args.finishedTimestamp,
    isSuccessful: args.isSuccessful,
    thread: args.thread,
    process: args.process,
  };
};


const validate = (args: CreateTestStep | TestStepsRow) => {
  validateTitle(args);
  validateTimestampsAndSuccess(args);
};

const applyPatch = (args: {
  row: TestStepsRow;
  patch: UpdateableFields;
}): TestStepsRow => {
  return {
    ...auditFields(args.row),
    id: args.row.id,
    testId: args.row.testId,
    name: firstNotUndefined(args.patch.name, args.row.name),
    startedTimestamp: firstNotUndefined(
      args.patch.startedTimestamp,
      args.row.startedTimestamp
    ),
    finishedTimestamp: firstNotUndefined(
      args.patch.finishedTimestamp,
      args.row.finishedTimestamp
    ),
    isSuccessful: firstNotUndefined(
      args.patch.isSuccessful,
      args.row.isSuccessful
    ),
    thread: firstNotUndefined(
      args.patch.thread,
      args.row.thread
    ),
    process: firstNotUndefined(
      args.patch.process,
      args.row.process
    ),
  };
};

const firstNotUndefined = <T>(
  arg1: NonUndefined<T> | undefined,
  arg2: NonUndefined<T>
): NonUndefined<T> => {
  return arg1 === undefined ? arg2 : arg1;
};

type NonUndefined<T> = T extends undefined ? never : T;

const convertRowToEntity = (row: TestStepsRow): TestStepEntity => {
  return {
    testId: row.testId,
    id: row.id,
    name: row.name,
    startedTimestamp: row.startedTimestamp,
    finishedTimestamp: nullToUndefined(row.finishedTimestamp),
    isSuccessful: nullToUndefined(row.isSuccessful),
    thread: nullToUndefined(row.thread),
    process: nullToUndefined(row.process),
    ...auditFields(row),
  };
};

const nullToUndefined = <T>(
  value: NonNullable<T> | null
): NonNullable<T> | undefined => {
  return value === null ? undefined : value;
};


export type TestStepsTable = typeof testEntitySteps;

export type TestStepsRow = TestStepsTable["$inferSelect"];

type UpdateableFields = {
  name: string | undefined;
  startedTimestamp: Date | undefined;
  finishedTimestamp: Date | null | undefined;
  isSuccessful: boolean | null | undefined;
  thread: string | null | undefined;
  process: string | null | undefined;
};

type ReplaceNullWithUndefined<T extends Object> = {
  [k in keyof T]: null extends T[k] ? Exclude<T[k], null> | undefined : T[k];
};
