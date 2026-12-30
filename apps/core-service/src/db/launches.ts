import { auditFields, creationAudit, updateAudit, type AuditFields } from "./audit.js";
import { launches } from "@total-report/core-schema/schema";
import { and, count, desc, eq, ilike, type SQL } from "drizzle-orm";
import { NodePgQueryResultHKT } from "drizzle-orm/node-postgres/session";
import { PgDatabase } from "drizzle-orm/pg-core/db";
import { Paginated } from "../db-common/types.js";
import { validateTimestamps } from "../validations/validations.js";
import { assertUuidV7 } from "../utils/uuid-v7.js";
import { Attribute } from "./attributes.js";
import { LaunchAttributesDAO } from "./launch-attributes.js";
import { loadSavedFilterCriteria } from "./saved-filters.js";
import { db as defaultDB } from "./setup.js";
import { descNullsLast, idsCondition } from "./sql-helpers.js";

export class LaunchesDAO {
  db: PgDatabase<NodePgQueryResultHKT, Record<string, unknown>>;

  constructor(
    db: PgDatabase<NodePgQueryResultHKT, Record<string, unknown>> = defaultDB
  ) {
    this.db = db;
  }

  async create(args: CreateLaunch, userId: number): Promise<LaunchEntity> {
    assertUuidV7(args.id);
    validateLaunch(args);

    return await this.db.transaction(async (tx) => {
      const found = await tx
        .insert(launches)
        .values({
          id: args.id,
          name: args.name,
          arguments: args.arguments,
          startedTimestamp: args.startedTimestamp,
          finishedTimestamp: args.finishedTimestamp,
          ...creationAudit(userId),
        })
        .returning();

      const attributes = await new LaunchAttributesDAO(tx).create(
        args.id,
        args.attributes ?? [],
      );

      return rowToEntity(found[0]!, attributes);
    });
  }

  async findById(id: string): Promise<LaunchEntity | undefined> {
    const found = await this.db
      .select()
      .from(launches)
      .where(eq(launches.id, id));
    if (found.length === 0) {
      return undefined;
    }
    const attributesByLaunch = await new LaunchAttributesDAO(this.db).findByLaunchIds(
      [id],
    );
    return rowToEntity(found[0]!, attributesByLaunch.get(id) ?? []);
  }

  async find(params: FindLaunches): Promise<Paginated<LaunchEntity>> {
    const data = await this.db.transaction(async (tx) => {
      const filters: SQL[] = [];
      const addFilters = (
        titleContains: string | undefined,
        attributes: Attribute[] | undefined,
      ) => {
        if (titleContains && titleContains.length > 0) {
          filters.push(
            ilike(
              launches.name,
              `%${titleContains.replace(/[%_]/g, "\\$&")}%`,
            ),
          );
        }
        for (const attribute of attributes ?? []) {
          filters.push(new LaunchAttributesDAO(tx).exists(attribute));
        }
      };
      addFilters(params.titleContains, params.attr);

      if (params.savedFilterId !== undefined) {
        const criteria = await loadSavedFilterCriteria(
          tx,
          params.savedFilterId,
          "launches",
        );
        if (criteria.ids !== undefined) {
          filters.push(idsCondition(launches.id, criteria.ids, "uuid"));
        }
        addFilters(criteria["name~cnt"], criteria.attributes);
      }

      const whereClause = filters.length > 0 ? and(...filters) : undefined;

      const items = await tx
        .select()
        .from(launches)
        .where(whereClause)
        .orderBy(
          descNullsLast(launches.finishedTimestamp),
          desc(launches.startedTimestamp),
          desc(launches.id),
        )
        .limit(params.limit)
        .offset(params.offset);

      const total =
        (await tx.select({ value: count() }).from(launches).where(whereClause)).at(0)
          ?.value ?? 0;

      const attributesByLaunch = await new LaunchAttributesDAO(tx).findByLaunchIds(
        items.map((item) => item.id),
      );

      return {
        items: items.map((item) =>
          rowToEntity(item, attributesByLaunch.get(item.id) ?? []),
        ),
        total,
      };
    });

    return {
      items: data.items,
      pagination: {
        total: data.total,
        limit: params.limit,
        offset: params.offset,
      },
    };
  }

  /**
   * Find the count of launches.
   *
   * @param params The parameters to find the count of launches.
   * @returns The count of launches.
   */
  async findCount(params: FindCountParams): Promise<number> {
    const result =
      (
        await this.db
          .select({
            value: count(),
          })
          .from(launches)
      ).at(0)?.value ?? 0;

    return result;
  }

  async patch(args: PatchLaunch, userId: number): Promise<LaunchEntity> {
    const result = await this.db.transaction(async (tx) => {
      const launchFromDb = await new LaunchesDAO(tx).findById(args.id);

      if (launchFromDb === undefined) {
        throw new Error(`Launch with id ${args.id} not found`);
      }

      let update: SetColumnsValues = convertToSetColumns(args);

      const expectedRow = {
        ...launchFromDb,
        ...update,
      };

      validateLaunch(expectedRow);

      if (Object.keys(update).length > 0 || args.attributes !== undefined) {
        await tx
          .update(launches)
          .set({ ...update, ...updateAudit(userId) })
          .where(eq(launches.id, args.id));
      }

      if (args.attributes !== undefined) {
        await new LaunchAttributesDAO(tx).replace(args.id, args.attributes);
      }

      return (await new LaunchesDAO(tx).findById(args.id))!;
    });

    return result;
  }

  async deleteById(id: string): Promise<void> {
    const { deleteAttachmentBlobs, TestAttachmentsDAO } = await import(
      "./test-attachments.js"
    );
    const blobRefs = await new TestAttachmentsDAO(
      this.db,
    ).listBlobRefsForLaunchId(id);
    await this.db.transaction(async (tx) => {
      // cascade delete should handle related tables
      await tx.delete(launches).where(eq(launches.id, id));
    });
    await deleteAttachmentBlobs(blobRefs);
  }
}

const validateLaunch = (args: {
  name: string;
  startedTimestamp: Date;
  finishedTimestamp?: Date | null;
}) => {
  if (args.name.length === 0) {
    throw new Error("Name should not be empty.");
  }

  validateTimestamps(args);
};

type CreateLaunch = {
  id: string;
  name: string;
  arguments?: string;
  startedTimestamp: Date;
  finishedTimestamp?: Date;
  attributes?: Attribute[];
};

type FindLaunches = {
  savedFilterId?: string;
  limit: number;
  offset: number;
  testCaseId?: string;
  parametersHash?: string;
  titleContains?: string;
  attr?: Attribute[];
};

/**
 * The parameters to find the count of launches.
 */
type FindCountParams = {};

type PatchLaunch = {
  id: string;
  name?: string;
  startedTimestamp?: Date;
  finishedTimestamp?: Date | null;
  attributes?: Attribute[];
};

type SetColumnsValues = {
  name?: string;
  startedTimestamp?: Date;
  finishedTimestamp?: Date | null;
};

type LaunchRow = typeof launches.$inferSelect;

type LaunchEntity = AuditFields & {
  id: string;
  name: string;
  arguments?: string;
  startedTimestamp: Date;
  finishedTimestamp?: Date;
  attributes: Attribute[];
};

const rowToEntity = (
  row: LaunchRow,
  attributes: Attribute[] = [],
): LaunchEntity => {
  return {
    id: row.id,
    name: row.name,
    arguments: row.arguments ?? undefined,
    startedTimestamp: row.startedTimestamp,
    finishedTimestamp: row.finishedTimestamp ?? undefined,
    attributes,
    ...auditFields(row),
  };
};

const convertToSetColumns = (args: PatchLaunch) => {
  let update: SetColumnsValues = {};
  if (args.name !== undefined) {
    update = { ...update, name: args.name };
  }

  if (args.startedTimestamp !== undefined) {
    update = {
      ...update,
      startedTimestamp: args.startedTimestamp,
    };
  }

  if (args.finishedTimestamp !== undefined) {
    if (args.finishedTimestamp === null) {
      update = { ...update, finishedTimestamp: null };
    } else {
      update = {
        ...update,
        finishedTimestamp: args.finishedTimestamp,
      };
    }
  }
  return update;
};
