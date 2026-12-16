import { testArtifacts, testEntities } from "@total-report/core-schema/schema";
import { and, count, desc, eq } from "drizzle-orm";
import { NodePgQueryResultHKT } from "drizzle-orm/node-postgres/session";
import { PgDatabase } from "drizzle-orm/pg-core/db";
import { Paginated } from "../db-common/types.js";
import {
  ConflictError,
  TestNotFoundError,
  ValidationError,
} from "../errors/errors.js";
import { assertUuidV7 } from "../utils/uuid-v7.js";
import { validateArtifactPayload } from "../validations/artifact-schema.js";
import { ArtifactTypesDAO } from "./artifact-types.js";
import { Attribute } from "./attributes.js";
import { db as defaultDB } from "./setup.js";
import { TestArtifactAttributesDAO } from "./test-artifact-attributes.js";

export type TestArtifactEntity = {
  id: string;
  testId: string;
  launchId: string;
  correlationId: string;
  testStartedTimestamp: Date;
  typeId: string;
  name: string;
  payload: Record<string, unknown>;
  attributes: Attribute[];
  createdTimestamp: Date;
};

export class TestArtifactsDAO {
  db: PgDatabase<NodePgQueryResultHKT, Record<string, unknown>>;

  constructor(
    db: PgDatabase<NodePgQueryResultHKT, Record<string, unknown>> = defaultDB,
  ) {
    this.db = db;
  }

  async create(args: CreateTestArtifact): Promise<TestArtifactEntity> {
    assertUuidV7(args.id);

    const artifactType = await new ArtifactTypesDAO(this.db).findById(
      args.typeId,
    );
    if (artifactType === undefined) {
      throw new ValidationError(
        `Artifact type with id ${args.typeId} is not found.`,
      );
    }

    validateArtifactPayload(artifactType.schema, args.payload);

    return await this.db.transaction(async (tx) => {
      const tests = await tx
        .select({
          id: testEntities.id,
          launchId: testEntities.launchId,
          correlationId: testEntities.titleHash,
          startedTimestamp: testEntities.startedTimestamp,
        })
        .from(testEntities)
        .where(eq(testEntities.id, args.testId));

      const test = tests[0];
      if (test === undefined) {
        throw new TestNotFoundError(args.testId);
      }

      let inserted;
      try {
        inserted = await tx
          .insert(testArtifacts)
          .values({
            id: args.id,
            testId: args.testId,
            typeId: args.typeId,
            name: args.name,
            payload: args.payload,
            createdTimestamp: new Date(),
          })
          .returning();
      } catch (error) {
        if (isUniqueViolation(error)) {
          throw new ConflictError(
            `Artifact with id ${args.id} already exists.`,
          );
        }
        throw error;
      }

      const row = inserted[0]!;
      const attributes = await new TestArtifactAttributesDAO(tx).create(
        row.id,
        args.attributes,
      );

      return {
        id: row.id,
        testId: row.testId,
        launchId: test.launchId,
        correlationId: test.correlationId,
        testStartedTimestamp: test.startedTimestamp,
        typeId: row.typeId,
        name: row.name,
        payload: row.payload,
        attributes,
        createdTimestamp: row.createdTimestamp,
      };
    });
  }

  async findById(id: string): Promise<TestArtifactEntity | undefined> {
    const rows = await this.db
      .select({
        id: testArtifacts.id,
        testId: testArtifacts.testId,
        typeId: testArtifacts.typeId,
        name: testArtifacts.name,
        payload: testArtifacts.payload,
        createdTimestamp: testArtifacts.createdTimestamp,
        launchId: testEntities.launchId,
        correlationId: testEntities.titleHash,
        testStartedTimestamp: testEntities.startedTimestamp,
      })
      .from(testArtifacts)
      .innerJoin(testEntities, eq(testArtifacts.testId, testEntities.id))
      .where(eq(testArtifacts.id, id));

    const row = rows[0];
    if (row === undefined) {
      return undefined;
    }

    const attributesByArtifact = await new TestArtifactAttributesDAO(
      this.db,
    ).findByArtifactIds([id]);

    return {
      id: row.id,
      testId: row.testId,
      launchId: row.launchId,
      correlationId: row.correlationId,
      testStartedTimestamp: row.testStartedTimestamp,
      typeId: row.typeId,
      name: row.name,
      payload: row.payload,
      attributes: attributesByArtifact.get(id) ?? [],
      createdTimestamp: row.createdTimestamp,
    };
  }

  async find(params: FindTestArtifacts): Promise<Paginated<TestArtifactEntity>> {
    return await this.db.transaction(async (tx) => {
      const filters = [];
      if (params.typeId !== undefined) {
        filters.push(eq(testArtifacts.typeId, params.typeId));
      }
      if (params.testId !== undefined) {
        filters.push(eq(testArtifacts.testId, params.testId));
      }
      for (const attribute of params.attr ?? []) {
        filters.push(new TestArtifactAttributesDAO(tx).exists(attribute));
      }
      const whereClause = filters.length > 0 ? and(...filters) : undefined;

      const items = await tx
        .select({
          id: testArtifacts.id,
          testId: testArtifacts.testId,
          typeId: testArtifacts.typeId,
          name: testArtifacts.name,
          payload: testArtifacts.payload,
          createdTimestamp: testArtifacts.createdTimestamp,
          launchId: testEntities.launchId,
          correlationId: testEntities.titleHash,
          testStartedTimestamp: testEntities.startedTimestamp,
        })
        .from(testArtifacts)
        .innerJoin(testEntities, eq(testArtifacts.testId, testEntities.id))
        .where(whereClause)
        .orderBy(desc(testArtifacts.createdTimestamp), desc(testArtifacts.id))
        .limit(params.limit)
        .offset(params.offset);

      const total =
        (
          await tx
            .select({ value: count() })
            .from(testArtifacts)
            .innerJoin(testEntities, eq(testArtifacts.testId, testEntities.id))
            .where(whereClause)
        ).at(0)?.value ?? 0;

      const attributesByArtifact = await new TestArtifactAttributesDAO(
        tx,
      ).findByArtifactIds(items.map((item) => item.id));

      return {
        items: items.map((item) => ({
          id: item.id,
          testId: item.testId,
          launchId: item.launchId,
          correlationId: item.correlationId,
          testStartedTimestamp: item.testStartedTimestamp,
          typeId: item.typeId,
          name: item.name,
          payload: item.payload,
          attributes: attributesByArtifact.get(item.id) ?? [],
          createdTimestamp: item.createdTimestamp,
        })),
        pagination: {
          total,
          limit: params.limit,
          offset: params.offset,
        },
      };
    });
  }

  async deleteById(id: string): Promise<boolean> {
    const deleted = await this.db
      .delete(testArtifacts)
      .where(eq(testArtifacts.id, id))
      .returning({ id: testArtifacts.id });
    return deleted.length > 0;
  }
}

type CreateTestArtifact = {
  id: string;
  testId: string;
  typeId: string;
  name: string;
  payload: Record<string, unknown>;
  attributes: Attribute[];
};

type FindTestArtifacts = {
  limit: number;
  offset: number;
  typeId?: string;
  testId?: string;
  attr?: Attribute[];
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
