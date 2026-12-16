import {
  launches,
  testEntities,
  testStatuses,
} from "@total-report/core-schema/schema";
import {
  and,
  count,
  countDistinct,
  desc,
  eq,
  ilike,
  inArray,
  like,
  ne,
  sql,
  SQLWrapper,
} from "drizzle-orm";
import { NodePgQueryResultHKT } from "drizzle-orm/node-postgres/session";
import { PgDatabase } from "drizzle-orm/pg-core/db";
import { Paginated, PaginationParams } from "../db-common/types.js";
import { TestNotFoundError } from "../errors/errors.js";
import type {
  BusinessTreeUniqueness,
  TestUniqueness,
} from "@total-report/core-contract/tests";
import {
  childBusinessPath,
  likePrefixPattern,
  normalizeBusinessPath,
} from "../utils/business-path.js";
import {
  childCanonical,
  firstCanonicalSegment,
  formatCodePathHead,
  normalizeCodePath,
  resolveCodeTreePrefix,
  resolveStoredCodePath,
} from "../utils/code-path.js";
import { CodeLanguagesDAO } from "./code-languages.js";
import { descNullsLast, sqlColumns } from "./sql-helpers.js";
import {
  validateTimestampsAndStatus,
  validateTitle,
} from "../validations/validations.js";
import { Attribute } from "./attributes.js";
import { db as defaultDB } from "./setup.js";
import { TestAttributesDAO } from "./test-attributes.js";

/**
 * Data access object for tests.
 */
export class TestsDAO {
  db: PgDatabase<NodePgQueryResultHKT, Record<string, unknown>>;

  constructor(
    db: PgDatabase<NodePgQueryResultHKT, Record<string, unknown>> = defaultDB,
  ) {
    this.db = db;
  }

  /**
   * Create a new test entity.
   *
   * @param {CreateTestArguments} args Arguments for creating a new test entity.
   * @returns Created test entity.
   */
  async create(args: CreateTestArguments): Promise<TestEntity> {
    const result = await this.db.transaction(async (tx) => {
      validate(args);

      const codeLocation = normalizeCodePath(
        {
          codeLanguage: args.codeLanguage,
          codePath: args.codePath,
        },
        await new CodeLanguagesDAO(tx).catalog(),
      );

      const test = await (
        await tx
          .insert(testEntities)
          .values({
            id: args.id,
            launchId: args.launchId,
            entityType: args.entityType,
            title: args.title,
            arguments: args.arguments,
            externalArguments: args.externalArguments,
            startedTimestamp: args.startedTimestamp,
            finishedTimestamp: args.finishedTimestamp,
            statusId: args.statusId,
            titleHash: args.correlationId,
            argumentsHash: args.argumentsHash,
            externalArgumentsHash: args.externalArgumentsHash,
            businessPath: normalizeBusinessPath(args.businessPath),
            codeLanguage: codeLocation.codeLanguage,
            codePath: codeLocation.codePath,
            codeHead: codeLocation.head,
            codeMethod: codeLocation.method,
          })
          .returning()
      ).at(0)!;

      const attributes = await new TestAttributesDAO(tx).create(
        test.id,
        args.attributes ?? [],
      );

      return convertToEntity(test, attributes);
    });

    return result;
  }

  /**
   * Find a test entity by id.
   *
   * @param id Id of the test entity.
   * @returns After test entity with the provided id.
   */
  findById(id: string): Promise<TestEntity | undefined> {
    return this.db.transaction(async (tx) => {
      const testRow = await this.db
        .select()
        .from(testEntities)
        .where(eq(testEntities.id, id))
        .execute()
        .then((result) => {
          if (result.length === 0) {
            return undefined;
          }
          return result[0];
        });

      if (testRow == undefined) {
        return undefined;
      }

      const attributesByTest = await new TestAttributesDAO(tx).findByTestIds([
        id,
      ]);
      return convertToEntity(testRow, attributesByTest.get(id) ?? []);
    });
  }

  /**
   * Patch a test entity.
   *
   * @param args Arguments for patching a test entity.
   * @returns Patched test entity.
   */
  patch(args: PatchTest): Promise<TestEntity> {
    return this.db.transaction(async (tx) => {
      const testRow = await this.findRowById(tx, args.id);

      if (testRow == undefined) {
        throw new TestNotFoundError(args.id);
      }

      const codeLocation = resolveStoredCodePath(
        testRow,
        args,
        await new CodeLanguagesDAO(tx).catalog(),
      );
      const rowPatch = {
        ...takeTestRowUpdateableFields(args),
        ...codeLocation,
      };

      const expectedRow = applyPatchToTestRow({
        row: testRow,
        patch: rowPatch,
      });

      validate(expectedRow);
      const hasRowUpdates = Object.values(rowPatch).some(
        (value) => value !== undefined,
      );

      const updatedTest = hasRowUpdates
        ? (
            await tx
              .update(testEntities)
              .set(rowPatch)
              .where(eq(testEntities.id, args.id))
              .returning()
          ).at(0)!
        : testRow;

      if (args.attributes !== undefined) {
        await new TestAttributesDAO(tx).replace(args.id, args.attributes);
      }

      const attributesByTest = await new TestAttributesDAO(tx).findByTestIds([
        args.id,
      ]);
      return convertToEntity(updatedTest, attributesByTest.get(args.id) ?? []);
    });
  }

  /**
   * Delete a test entity by id.
   *
   * @param id Id of the test entity.
   */
  async deleteById(id: string): Promise<void> {
    const { deleteAttachmentBlobs, TestAttachmentsDAO } = await import(
      "./test-attachments.js"
    );
    const blobRefs = await new TestAttachmentsDAO(this.db).listBlobRefsForTestIds([
      id,
    ]);
    await this.db.transaction(async (tx) => {
      await tx.delete(testEntities).where(eq(testEntities.id, id));
    });
    await deleteAttachmentBlobs(blobRefs);
  }

  protected findRowById = async (
    db: PgDatabase<NodePgQueryResultHKT, Record<string, unknown>>,
    id: string,
  ) => {
    return await db
      .select()
      .from(testEntities)
      .where(eq(testEntities.id, id))
      .execute()
      .then((result) => {
        if (result.length === 0) {
          return undefined;
        }
        return result[0];
      });
  };

  protected insertRow = async (
    db: PgDatabase<NodePgQueryResultHKT, Record<string, unknown>>,
    args: CreateTestArguments,
  ) => {
    return;
  };

  /**
   * Find test entities.
   *
   * @param search The search parameters.
   * @param pagination The pagination parameters.
   * @returns The paginated list of test entities.
   */
  async find(
    search: TestEntitySearch,
    pagination: PaginationParams,
  ): Promise<Paginated<TestEntity>> {
    return await this.db.transaction(async (tx) => {
      //TODO rewrite this mess fully to something more readable
      const filters: SQLWrapper[] = [];

      if (search.launchId !== undefined) {
        filters.push(eq(testEntities.launchId, search.launchId));
      }

      if (search.correlationId !== undefined) {
        filters.push(eq(testEntities.titleHash, search.correlationId));
      }

      if (search.argumentsHash !== undefined) {
        filters.push(eq(testEntities.argumentsHash, search.argumentsHash));
      }

      if (search.statusIds !== undefined) {
        filters.push(inArray(testEntities.statusId, search.statusIds));
      }

      if (search.externalArgumentsHash !== undefined) {
        filters.push(
          eq(testEntities.externalArgumentsHash, search.externalArgumentsHash),
        );
      }

      if (search.entityTypes !== undefined) {
        filters.push(inArray(testEntities.entityType, search.entityTypes));
      }

      if (search.titleContains !== undefined) {
        const escapedTitle = search.titleContains
          .replace(/%/g, "\\%")
          .replace(/_/g, "\\_");
        filters.push(ilike(testEntities.title, `%${escapedTitle}%`));
      }

      for (const attribute of search.attr ?? []) {
        filters.push(new TestAttributesDAO(tx).exists(attribute));
      }

      const uniqueness: TestUniqueness = search.uniqueness ?? "none";
      const partitionBy =
        uniqueness === "overall"
          ? sqlColumns(
              testEntities.entityType,
              testEntities.titleHash,
              testEntities.argumentsHash,
              testEntities.externalArgumentsHash,
            )
          : uniqueness === "params"
            ? sqlColumns(
                testEntities.entityType,
                testEntities.titleHash,
                testEntities.argumentsHash,
              )
            : null;

      const entitiesCount = (
        await tx
          .select({
            value:
              uniqueness === "overall"
                ? countDistinct(
                    sql`(${sqlColumns(
                      testEntities.entityType,
                      testEntities.titleHash,
                      testEntities.argumentsHash,
                      testEntities.externalArgumentsHash,
                    )})`,
                  )
                : uniqueness === "params"
                  ? countDistinct(
                      sql`(${sqlColumns(
                        testEntities.entityType,
                        testEntities.titleHash,
                        testEntities.argumentsHash,
                      )})`,
                    )
                  : count(),
          })
          .from(testEntities)
          .where(and(...filters))
      )[0]!.value;

      const selectItems = tx
        .select({
          launchId: testEntities.launchId,
          id: testEntities.id,
          title: testEntities.title,
          arguments: testEntities.arguments,
          externalArguments: testEntities.externalArguments,
          startedTimestamp: testEntities.startedTimestamp,
          finishedTimestamp: testEntities.finishedTimestamp,
          entityType: testEntities.entityType,
          statusId: testEntities.statusId,
          titleHash: testEntities.titleHash,
          argumentsHash: testEntities.argumentsHash,
          externalArgumentsHash: testEntities.externalArgumentsHash,
          businessPath: testEntities.businessPath,
          codeLanguage: testEntities.codeLanguage,
          codePath: testEntities.codePath,
          codeHead: testEntities.codeHead,
          codeMethod: testEntities.codeMethod,
        })
        .from(testEntities)
        .where(and(...filters));

      const queryItems = () => {
        if (partitionBy !== null) {
          const subquery = tx
            .select({
              launchId: testEntities.launchId,
              id: testEntities.id,
              title: testEntities.title,
              arguments: testEntities.arguments,
              externalArguments: testEntities.externalArguments,
              startedTimestamp: testEntities.startedTimestamp,
              finishedTimestamp: testEntities.finishedTimestamp,
              entityType: testEntities.entityType,
              statusId: testEntities.statusId,
              titleHash: testEntities.titleHash,
              argumentsHash: testEntities.argumentsHash,
              externalArgumentsHash: testEntities.externalArgumentsHash,
              businessPath: testEntities.businessPath,
              codeLanguage: testEntities.codeLanguage,
              codePath: testEntities.codePath,
              codeHead: testEntities.codeHead,
              codeMethod: testEntities.codeMethod,
              rank: sql`rank() over (partition by ${partitionBy} order by ${descNullsLast(testEntities.finishedTimestamp)}, ${desc(testEntities.startedTimestamp)}, ${desc(testEntities.id)})`.as(
                "rank",
              ),
            })
            .from(testEntities)
            .where(and(...filters))
            .as("t");

          return tx
            .select({
              launchId: subquery.launchId,
              id: subquery.id,
              title: subquery.title,
              arguments: subquery.arguments,
              externalArguments: subquery.externalArguments,
              startedTimestamp: subquery.startedTimestamp,
              finishedTimestamp: subquery.finishedTimestamp,
              entityType: subquery.entityType,
              statusId: subquery.statusId,
              titleHash: subquery.titleHash,
              argumentsHash: subquery.argumentsHash,
              externalArgumentsHash: subquery.externalArgumentsHash,
              businessPath: subquery.businessPath,
              codeLanguage: subquery.codeLanguage,
              codePath: subquery.codePath,
              codeHead: subquery.codeHead,
              codeMethod: subquery.codeMethod,
            })
            .from(subquery)
            .where(eq(subquery.rank, 1))
            .orderBy(
              descNullsLast(subquery.finishedTimestamp),
              desc(subquery.startedTimestamp),
              desc(subquery.id),
            )
            .limit(pagination.limit)
            .offset(pagination.offset);
        } else {
          return selectItems
            .orderBy(
              descNullsLast(testEntities.finishedTimestamp),
              desc(testEntities.startedTimestamp),
              desc(testEntities.id),
            )
            .limit(pagination.limit)
            .offset(pagination.offset);
        }
      };

      const entities = await queryItems();
      const attributesByTest = await new TestAttributesDAO(tx).findByTestIds(
        entities.map((entity) => entity.id),
      );

      return {
        pagination: {
          total: entitiesCount,
          limit: pagination.limit,
          offset: pagination.offset,
        },
        items: entities.map((entity) =>
          rowToEntitty(entity, attributesByTest.get(entity.id) ?? []),
        ),
      };
    });
  }

  async countsByStatuses(params: CountsByStatusesFilter) {
    const testEntitiesFiltered =
      params.distinct === true
        ? this.db
            .$with("test_entities_filtered")
            .as(distinctFilterTestEntities(this.db, params.launchId))
        : this.db
            .$with("test_entities_filtered")
            .as(filterTestEntities(this.db, params.launchId));

    const result = await this.db
      .with(testEntitiesFiltered)
      .select({
        entityType: testEntitiesFiltered.entityType,
        statusGroupId: testStatuses.groupId,
        statusId: testEntitiesFiltered.statusId,
        count: count(),
      })
      .from(testEntitiesFiltered)
      .leftJoin(
        testStatuses,
        eq(testEntitiesFiltered.statusId, testStatuses.id),
      )
      .groupBy(
        testEntitiesFiltered.entityType,
        testStatuses.groupId,
        testEntitiesFiltered.statusId,
      )
      .execute();

    return result;
  }

  /**
   * Immediate children under a business-path prefix within a filtered test set.
   * Always deduped by uniqueness mode (params | overall).
   */
  async findBusinessTree(
    search: TestEntitySearch,
    businessPathPrefixRaw: string | undefined,
    uniqueness: BusinessTreeUniqueness = "params",
  ): Promise<BusinessTreeResult> {
    const businessPathPrefix = normalizeBusinessPath(businessPathPrefixRaw);

    return await this.db.transaction(async (tx) => {
      const filters = buildTestEntityFilters(tx, search);
      const whereClause = filters.length > 0 ? and(...filters) : sql`true`;

      const partitionBy =
        uniqueness === "overall"
          ? sqlColumns(
              testEntities.entityType,
              testEntities.titleHash,
              testEntities.argumentsHash,
              testEntities.externalArgumentsHash,
            )
          : sqlColumns(
              testEntities.entityType,
              testEntities.titleHash,
              testEntities.argumentsHash,
            );

      const ranked = tx
        .select({
          id: testEntities.id,
          title: testEntities.title,
          launchId: testEntities.launchId,
          statusId: testEntities.statusId,
          entityType: testEntities.entityType,
          businessPath: testEntities.businessPath,
          startedTimestamp: testEntities.startedTimestamp,
          rank: sql`rank() over (partition by ${partitionBy} order by ${descNullsLast(testEntities.finishedTimestamp)}, ${desc(testEntities.id)})`.as(
            "rank",
          ),
        })
        .from(testEntities)
        .where(whereClause)
        .as("ranked_business_tests");

      const uniqueTests = tx
        .select({
          id: ranked.id,
          title: ranked.title,
          launchId: ranked.launchId,
          statusId: ranked.statusId,
          entityType: ranked.entityType,
          businessPath: ranked.businessPath,
          startedTimestamp: ranked.startedTimestamp,
        })
        .from(ranked)
        .where(eq(ranked.rank, 1))
        .as("unique_business_tests");

      const leafRows = await tx
        .select({
          id: uniqueTests.id,
          title: uniqueTests.title,
          launchId: uniqueTests.launchId,
          statusId: uniqueTests.statusId,
          entityType: uniqueTests.entityType,
          businessPath: uniqueTests.businessPath,
          startedTimestamp: uniqueTests.startedTimestamp,
        })
        .from(uniqueTests)
        .where(eq(uniqueTests.businessPath, businessPathPrefix));

      const underPrefixFilter =
        businessPathPrefix === ""
          ? ne(uniqueTests.businessPath, "")
          : like(
              uniqueTests.businessPath,
              likePrefixPattern(businessPathPrefix),
            );

      const descendantRows = await tx
        .select({
          businessPath: uniqueTests.businessPath,
          statusId: uniqueTests.statusId,
        })
        .from(uniqueTests)
        .where(underPrefixFilter);

      const branchMap = new Map<
        string,
        {
          name: string;
          businessPath: string;
          statusCounts: Record<string, number>;
        }
      >();

      for (const row of descendantRows) {
        const relative =
          businessPathPrefix === ""
            ? row.businessPath
            : row.businessPath.slice(businessPathPrefix.length + 1);
        const segment = relative.split("/")[0];
        if (!segment) {
          continue;
        }
        const branchPath = childBusinessPath(businessPathPrefix, segment);
        let branch = branchMap.get(branchPath);
        if (!branch) {
          branch = {
            name: segment,
            businessPath: branchPath,
            statusCounts: {},
          };
          branchMap.set(branchPath, branch);
        }
        const statusKey = row.statusId ?? "";
        branch.statusCounts[statusKey] =
          (branch.statusCounts[statusKey] ?? 0) + 1;
      }

      const branchNodes: BusinessTreeBranchNode[] = [...branchMap.values()]
        .sort((a, b) => a.name.localeCompare(b.name))
        .map((branch) => ({
          type: "branch" as const,
          name: branch.name,
          businessPath: branch.businessPath,
          statusCounts: branch.statusCounts,
          hasChildren: true,
        }));

      const attributesByTest = await attributesByTestId(
        tx,
        leafRows.map((row) => row.id),
      );
      const testNodes: BusinessTreeTestNode[] = leafRows
        .slice()
        .sort((a, b) => a.title.localeCompare(b.title))
        .map((row) => ({
          type: "test" as const,
          name: row.title,
          businessPath: row.businessPath,
          testId: row.id,
          launchId: row.launchId,
          statusId: row.statusId ?? undefined,
          entityType: row.entityType,
          startedTimestamp: row.startedTimestamp.toISOString(),
          attributes: attributesByTest.get(row.id) ?? [],
        }));

      return {
        businessPathPrefix,
        nodes: [...branchNodes, ...testNodes],
      };
    });
  }

  /**
   * Immediate children under a code-path head within a filtered test set.
   * The root (no language) lists languages. Branches are head segments.
   * A test whose head equals the prefix is a leaf named by its method.
   * Always deduped by uniqueness mode.
   */
  async findCodeTree(
    search: TestEntitySearch,
    codeLanguageRaw: string | undefined,
    codePathPrefixRaw: string | undefined,
    uniqueness: BusinessTreeUniqueness = "params",
  ): Promise<CodeTreeResult> {
    const catalog = await new CodeLanguagesDAO(this.db).catalog();
    const prefix = resolveCodeTreePrefix(
      codeLanguageRaw,
      codePathPrefixRaw,
      catalog,
    );

    return await this.db.transaction(async (tx) => {
      const filters = buildTestEntityFilters(tx, search);
      if (prefix.codeLanguage !== "") {
        filters.push(eq(testEntities.codeLanguage, prefix.codeLanguage));
      }
      const whereClause = filters.length > 0 ? and(...filters) : sql`true`;

      const partitionBy =
        uniqueness === "overall"
          ? sqlColumns(
              testEntities.entityType,
              testEntities.titleHash,
              testEntities.argumentsHash,
              testEntities.externalArgumentsHash,
            )
          : sqlColumns(
              testEntities.entityType,
              testEntities.titleHash,
              testEntities.argumentsHash,
            );

      const ranked = tx
        .select({
          id: testEntities.id,
          title: testEntities.title,
          launchId: testEntities.launchId,
          statusId: testEntities.statusId,
          entityType: testEntities.entityType,
          codeLanguage: testEntities.codeLanguage,
          codePath: testEntities.codePath,
          codeHead: testEntities.codeHead,
          codeMethod: testEntities.codeMethod,
          startedTimestamp: testEntities.startedTimestamp,
          rank: sql`rank() over (partition by ${partitionBy} order by ${descNullsLast(testEntities.finishedTimestamp)}, ${desc(testEntities.id)})`.as(
            "rank",
          ),
        })
        .from(testEntities)
        .where(whereClause)
        .as("ranked_code_tests");

      const uniqueTests = tx
        .select({
          id: ranked.id,
          title: ranked.title,
          launchId: ranked.launchId,
          statusId: ranked.statusId,
          entityType: ranked.entityType,
          codeLanguage: ranked.codeLanguage,
          codePath: ranked.codePath,
          codeHead: ranked.codeHead,
          codeMethod: ranked.codeMethod,
          startedTimestamp: ranked.startedTimestamp,
        })
        .from(ranked)
        .where(eq(ranked.rank, 1))
        .as("unique_code_tests");

      if (prefix.codeLanguage === "") {
        const rows = await tx
          .select({
            id: uniqueTests.id,
            title: uniqueTests.title,
            launchId: uniqueTests.launchId,
            statusId: uniqueTests.statusId,
            entityType: uniqueTests.entityType,
            codeLanguage: uniqueTests.codeLanguage,
            codePath: uniqueTests.codePath,
            startedTimestamp: uniqueTests.startedTimestamp,
          })
          .from(uniqueTests);
        const attributesByTest = await attributesByTestId(
          tx,
          rows.filter((row) => row.codeLanguage === "").map((row) => row.id),
        );

        return {
          codeLanguage: "",
          codePathPrefix: "",
          nodes: codeTreeRootNodes(rows, attributesByTest),
        };
      }

      const leafRows = await tx
        .select({
          id: uniqueTests.id,
          title: uniqueTests.title,
          launchId: uniqueTests.launchId,
          statusId: uniqueTests.statusId,
          entityType: uniqueTests.entityType,
          codeLanguage: uniqueTests.codeLanguage,
          codePath: uniqueTests.codePath,
          codeMethod: uniqueTests.codeMethod,
          startedTimestamp: uniqueTests.startedTimestamp,
        })
        .from(uniqueTests)
        .where(eq(uniqueTests.codeHead, prefix.head));

      const underPrefixFilter =
        prefix.head === ""
          ? ne(uniqueTests.codeHead, "")
          : like(uniqueTests.codeHead, likePrefixPattern(prefix.head));

      const descendantRows = await tx
        .select({
          codeHead: uniqueTests.codeHead,
          statusId: uniqueTests.statusId,
        })
        .from(uniqueTests)
        .where(underPrefixFilter);

      const branchMap = new Map<
        string,
        {
          name: string;
          codePath: string;
          statusCounts: Record<string, number>;
        }
      >();

      for (const row of descendantRows) {
        const relative =
          prefix.head === ""
            ? row.codeHead
            : row.codeHead.slice(prefix.head.length + 1);
        const segment = firstCanonicalSegment(relative);
        if (!segment) {
          continue;
        }
        const branchPath = childCanonical(prefix.head, segment);
        let branch = branchMap.get(branchPath);
        if (!branch) {
          branch = {
            name: segment,
            codePath: formatCodePathHead(
              prefix.codeLanguage,
              branchPath,
              catalog,
            ),
            statusCounts: {},
          };
          branchMap.set(branchPath, branch);
        }
        const statusKey = row.statusId ?? "";
        branch.statusCounts[statusKey] =
          (branch.statusCounts[statusKey] ?? 0) + 1;
      }

      const language = prefix.codeLanguage;
      const branchNodes: CodeTreeBranchNode[] = [...branchMap.values()]
        .sort((a, b) => a.name.localeCompare(b.name))
        .map((branch) => ({
          type: "branch" as const,
          name: branch.name,
          codeLanguage: language,
          codePath: branch.codePath,
          statusCounts: branch.statusCounts,
          hasChildren: true,
        }));

      const attributesByTest = await attributesByTestId(
        tx,
        leafRows.map((row) => row.id),
      );
      const testNodes: CodeTreeTestNode[] = leafRows
        .slice()
        .sort((a, b) =>
          (a.codeMethod || a.title).localeCompare(b.codeMethod || b.title),
        )
        .map((row) => ({
          type: "test" as const,
          name: row.codeMethod || row.title,
          codeLanguage: language,
          codePath: row.codePath,
          testId: row.id,
          launchId: row.launchId,
          statusId: row.statusId ?? undefined,
          entityType: row.entityType,
          startedTimestamp: row.startedTimestamp.toISOString(),
          attributes: attributesByTest.get(row.id) ?? [],
        }));

      return {
        codeLanguage: language,
        codePathPrefix: prefix.display,
        nodes: [...branchNodes, ...testNodes],
      };
    });
  }
}

const attributeLabel = (attribute: Attribute): string =>
  attribute.key === undefined
    ? attribute.value
    : `${attribute.key}=${attribute.value}`;

const attributesByTestId = async (
  tx: PgDatabase<NodePgQueryResultHKT, Record<string, unknown>>,
  testIds: string[],
): Promise<Map<string, Attribute[]>> => {
  const attributesByTest = await new TestAttributesDAO(tx).findByTestIds(
    testIds,
  );
  for (const attributes of attributesByTest.values()) {
    attributes.sort((left, right) =>
      attributeLabel(left).localeCompare(attributeLabel(right)),
    );
  }
  return attributesByTest;
};

const codeTreeRootNodes = (
  rows: {
    id: string;
    title: string;
    launchId: string;
    statusId: string | null;
    entityType: "beforeTest" | "test" | "afterTest";
    codeLanguage: string;
    codePath: string;
    startedTimestamp: Date;
  }[],
  attributesByTest: Map<string, Attribute[]>,
): (CodeTreeBranchNode | CodeTreeTestNode)[] => {
  const branches = new Map<string, { statusCounts: Record<string, number> }>();

  for (const row of rows) {
    if (row.codeLanguage === "") {
      continue;
    }
    let branch = branches.get(row.codeLanguage);
    if (!branch) {
      branch = { statusCounts: {} };
      branches.set(row.codeLanguage, branch);
    }
    const statusKey = row.statusId ?? "";
    branch.statusCounts[statusKey] = (branch.statusCounts[statusKey] ?? 0) + 1;
  }

  const branchNodes: CodeTreeBranchNode[] = [...branches.entries()]
    .sort(([left], [right]) => left.localeCompare(right))
    .map(([language, branch]) => ({
      type: "branch" as const,
      name: language,
      codeLanguage: language,
      codePath: "",
      statusCounts: branch.statusCounts,
      hasChildren: true,
    }));

  const testNodes: CodeTreeTestNode[] = rows
    .filter((row) => row.codeLanguage === "")
    .sort((a, b) => a.title.localeCompare(b.title))
    .map((row) => ({
      type: "test" as const,
      name: row.title,
      codeLanguage: "",
      codePath: "",
      testId: row.id,
      launchId: row.launchId,
      statusId: row.statusId ?? undefined,
      entityType: row.entityType,
      startedTimestamp: row.startedTimestamp.toISOString(),
      attributes: attributesByTest.get(row.id) ?? [],
    }));

  return [...branchNodes, ...testNodes];
};

const buildTestEntityFilters = (
  tx: PgDatabase<NodePgQueryResultHKT, Record<string, unknown>>,
  search: TestEntitySearch,
): SQLWrapper[] => {
  const filters: SQLWrapper[] = [];

  if (search.launchId !== undefined) {
    filters.push(eq(testEntities.launchId, search.launchId));
  }

  if (search.correlationId !== undefined) {
    filters.push(eq(testEntities.titleHash, search.correlationId));
  }

  if (search.argumentsHash !== undefined) {
    filters.push(eq(testEntities.argumentsHash, search.argumentsHash));
  }

  if (search.statusIds !== undefined) {
    filters.push(inArray(testEntities.statusId, search.statusIds));
  }

  if (search.externalArgumentsHash !== undefined) {
    filters.push(
      eq(testEntities.externalArgumentsHash, search.externalArgumentsHash),
    );
  }

  if (search.entityTypes !== undefined) {
    filters.push(inArray(testEntities.entityType, search.entityTypes));
  }

  if (search.titleContains !== undefined) {
    const escapedTitle = search.titleContains
      .replace(/%/g, "\\%")
      .replace(/_/g, "\\_");
    filters.push(ilike(testEntities.title, `%${escapedTitle}%`));
  }

  for (const attribute of search.attr ?? []) {
    filters.push(new TestAttributesDAO(tx).exists(attribute));
  }

  return filters;
};

const distinctFilterTestEntities = (
  db: PgDatabase<NodePgQueryResultHKT, Record<string, unknown>>,
  launchId: string | undefined,
) => {
  const testEntitiesWithDuplicationCounter = db
    .$with("test_entities_with_duplication_counter")
    .as(
      db
        .select({
          launchId: testEntities.launchId,
          id: testEntities.id,
          title: testEntities.title,
          startedTimestamp: testEntities.startedTimestamp,
          finishedTimestamp: testEntities.finishedTimestamp,
          entityType: testEntities.entityType,
          statusId: testEntities.statusId,
          titleHash: testEntities.titleHash,
          argumentsHash: testEntities.argumentsHash,
          externalArgumentsHash: testEntities.externalArgumentsHash,
          repeatCounter: sql`ROW_NUMBER() over (partition by ${sqlColumns(
            testEntities.entityType,
            testEntities.externalArgumentsHash,
            testEntities.titleHash,
            testEntities.argumentsHash,
          )} order by ${desc(testEntities.finishedTimestamp)}, ${desc(testEntities.id)})`.as(
            "repeat_counter",
          ),
        })
        .from(testEntities)
        .innerJoin(launches, eq(testEntities.launchId, launches.id))
        .where(
          launchId == undefined
            ? undefined
            : eq(testEntities.launchId, launchId),
        ),
    );

  return db
    .with(testEntitiesWithDuplicationCounter)
    .select()
    .from(testEntitiesWithDuplicationCounter)
    .where(eq(testEntitiesWithDuplicationCounter.repeatCounter, 1));
};

const filterTestEntities = (
  db: PgDatabase<NodePgQueryResultHKT, Record<string, unknown>>,
  launchId: string | undefined,
) => {
  return (
    db
      .select({
        launchId: testEntities.launchId,
        id: testEntities.id,
        title: testEntities.title,
        startedTimestamp: testEntities.startedTimestamp,
        finishedTimestamp: testEntities.finishedTimestamp,
        entityType: testEntities.entityType,
        statusId: testEntities.statusId,
        titleHash: testEntities.titleHash,
        argumentsHash: testEntities.argumentsHash,
        externalArgumentsHash: testEntities.externalArgumentsHash,
      })
      .from(testEntities)
      //TODO: don't need join if reportId is not defined
      .innerJoin(launches, eq(testEntities.launchId, launches.id))
      .where(
        launchId == undefined ? undefined : eq(testEntities.launchId, launchId),
      )
  );
};

export type CreateTestArguments = {
  id: string;
  launchId: string;
  title: string;
  entityType: "beforeTest" | "test" | "afterTest";
  startedTimestamp: Date;
  finishedTimestamp?: Date;
  statusId?: string;
  arguments?: {
    name: string;
    type: string;
    value: string | null;
  }[];
  externalArguments?: {
    name: string;
    type: string;
    value: string | null;
  }[];
  correlationId: string;
  argumentsHash: string;
  externalArgumentsHash: string;
  attributes?: Attribute[];
  businessPath?: string;
  /** Notation family. The original path is stored as sent. */
  codeLanguage?: string;
  /** Original path. Split into a head and a method on write. */
  codePath?: string;
};

export type TestEntity = ReplaceNullWithUndefined<TestsRow> & {
  attributes: Attribute[];
};

export type PatchTest = {
  id: string;
  title?: string;
  startedTimestamp?: Date;
  finishedTimestamp?: Date | null;
  statusId?: string | null;
  attributes?: Attribute[];
  businessPath?: string;
  /** Notation family. The original path is stored as sent. */
  codeLanguage?: string;
  /** Original path. Split into a head and a method on write. */
  codePath?: string;
};

const validate = (args: TestEntity | TestsRow | CreateTestArguments) => {
  validateTitle(args);
  validateTimestampsAndStatus(args);
};

const convertToEntity = (
  testRow: TestsRow,
  attributes: Attribute[] = [],
): TestEntity => {
  return {
    launchId: testRow.launchId,
    id: testRow.id,
    entityType: testRow.entityType,
    title: testRow.title,
    startedTimestamp: testRow.startedTimestamp,
    finishedTimestamp: testRow.finishedTimestamp ?? undefined,
    statusId: testRow.statusId ?? undefined,
    arguments: testRow.arguments ?? undefined,
    externalArguments: testRow.externalArguments ?? undefined,
    titleHash: testRow.titleHash,
    argumentsHash: testRow.argumentsHash,
    externalArgumentsHash: testRow.externalArgumentsHash,
    businessPath: testRow.businessPath,
    codeLanguage: testRow.codeLanguage,
    codePath: testRow.codePath,
    codeHead: testRow.codeHead,
    codeMethod: testRow.codeMethod,
    attributes,
  };
};

type TestsTable = typeof testEntities;

type TestsRow = TestsTable["$inferSelect"];

type NoNullField<T> = { [P in keyof T]: NonNullable<T[P]> };

type ReplaceNullWithUndefined<T extends Object> = {
  [k in keyof T]: null extends T[k] ? Exclude<T[k], null> | undefined : T[k];
};

export const takeTestRowUpdateableFields = (
  args: PatchTest,
): TestRowUpdateableFields => {
  return {
    title: args.title,
    startedTimestamp: args.startedTimestamp,
    finishedTimestamp: args.finishedTimestamp,
    statusId: args.statusId,
    businessPath:
      args.businessPath !== undefined
        ? normalizeBusinessPath(args.businessPath)
        : undefined,
  };
};

export const applyPatchToTestRow = (args: {
  row: TestsRow;
  patch: TestRowUpdateableFields;
}): TestsRow => {
  return {
    launchId: args.row.launchId,
    id: args.row.id,
    entityType: args.row.entityType,
    title: firstNotUndefined(args.patch.title, args.row.title),
    arguments: args.row.arguments,
    externalArguments: args.row.externalArguments,
    startedTimestamp: firstNotUndefined(
      args.patch.startedTimestamp,
      args.row.startedTimestamp,
    ),
    finishedTimestamp: firstNotUndefined(
      args.patch.finishedTimestamp,
      args.row.finishedTimestamp,
    ),
    statusId: firstNotUndefined(args.patch.statusId, args.row.statusId),
    titleHash: args.row.titleHash,
    argumentsHash: args.row.argumentsHash,
    externalArgumentsHash: args.row.externalArgumentsHash,
    businessPath: firstNotUndefined(
      args.patch.businessPath,
      args.row.businessPath,
    ),
    codeLanguage: firstNotUndefined(
      args.patch.codeLanguage,
      args.row.codeLanguage,
    ),
    codePath: firstNotUndefined(args.patch.codePath, args.row.codePath),
    codeHead: firstNotUndefined(args.patch.codeHead, args.row.codeHead),
    codeMethod: firstNotUndefined(args.patch.codeMethod, args.row.codeMethod),
  };
};

const firstNotUndefined = <T>(
  arg1: NonUndefined<T> | undefined,
  arg2: NonUndefined<T>,
): NonUndefined<T> => {
  return arg1 === undefined ? arg2 : arg1;
};

export type NonUndefined<T> = T extends undefined ? never : T;

export type TestRowUpdateableFields = {
  title: string | undefined;
  startedTimestamp: Date | undefined;
  finishedTimestamp: Date | null | undefined;
  statusId: string | null | undefined;
  businessPath: string | undefined;
  codeLanguage?: string;
  codePath?: string;
  codeHead?: string;
  codeMethod?: string;
};

export type BusinessTreeBranchNode = {
  type: "branch";
  name: string;
  businessPath: string;
  statusCounts: Record<string, number>;
  hasChildren: boolean;
};

export type BusinessTreeTestNode = {
  type: "test";
  name: string;
  businessPath: string;
  testId: string;
  launchId: string;
  statusId?: string;
  entityType: "beforeTest" | "test" | "afterTest";
  startedTimestamp: string;
  attributes: Attribute[];
};

export type BusinessTreeResult = {
  businessPathPrefix: string;
  nodes: (BusinessTreeBranchNode | BusinessTreeTestNode)[];
};

export type CodeTreeBranchNode = {
  type: "branch";
  name: string;
  codeLanguage: string;
  codePath: string;
  statusCounts: Record<string, number>;
  hasChildren: boolean;
};

export type CodeTreeTestNode = {
  type: "test";
  name: string;
  codeLanguage: string;
  codePath: string;
  testId: string;
  launchId: string;
  statusId?: string;
  entityType: "beforeTest" | "test" | "afterTest";
  startedTimestamp: string;
  attributes: Attribute[];
};

export type CodeTreeResult = {
  codeLanguage: string;
  codePathPrefix: string;
  nodes: (CodeTreeBranchNode | CodeTreeTestNode)[];
};

export type TestStepRowUpdateableFields = {
  title: string | undefined;
  createdTimestamp: Date | undefined;
  startedTimestamp: Date | null | undefined;
  finishedTimestamp: Date | null | undefined;
  isSuccessful: boolean | null | undefined;
  errorMessage: string | null | undefined;
};

export type Override<
  Type,
  NewType extends { [key in keyof Type]?: NewType[key] },
> = Omit<Type, keyof NewType> & NewType;

/**
 * Search parameters for finding test entities.
 */
export type TestEntitySearch = {
  entityTypes?: ("beforeTest" | "test" | "afterTest")[];
  launchId?: string;
  correlationId?: string;
  argumentsHash?: string;
  statusIds?: string[];
  externalArgumentsHash?: string;
  uniqueness?: TestUniqueness;
  titleContains?: string;
  attr?: Attribute[];
};

type TestEntityRow = {
  launchId: string;
  id: string;
  title: string;
  arguments:
    | {
        name: string;
        type: string;
        value: string | null;
      }[]
    | null;
  externalArguments:
    | {
        name: string;
        type: string;
        value: string | null;
      }[]
    | null;
  startedTimestamp: Date;
  finishedTimestamp: Date | null;
  entityType: "beforeTest" | "test" | "afterTest";
  statusId: string | null;
  titleHash: string;
  argumentsHash: string;
  externalArgumentsHash: string;
  businessPath: string;
  codeLanguage: string;
  codePath: string;
  codeHead: string;
  codeMethod: string;
};

type CountsByStatusesFilter = {
  launchId?: string;
  distinct: boolean;
};

const rowToEntitty = (row: TestEntityRow, attributes: Attribute[] = []) => {
  return {
    launchId: row.launchId,
    id: row.id,
    entityType: row.entityType,
    title: row.title,
    arguments: row.arguments ?? undefined,
    externalArguments: row.externalArguments ?? undefined,
    startedTimestamp: row.startedTimestamp,
    finishedTimestamp: row.finishedTimestamp ?? undefined,
    statusId: row.statusId ?? undefined,
    titleHash: row.titleHash,
    argumentsHash: row.argumentsHash,
    externalArgumentsHash: row.externalArgumentsHash,
    businessPath: row.businessPath,
    codeLanguage: row.codeLanguage,
    codePath: row.codePath,
    codeHead: row.codeHead,
    codeMethod: row.codeMethod,
    attributes,
  };
};
