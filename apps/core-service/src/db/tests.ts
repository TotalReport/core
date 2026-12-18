import {
  launches,
  testEntities,
  testIssues,
  testStatuses,
} from "@total-report/core-schema/schema";
import {
  and,
  count,
  countDistinct,
  desc,
  eq,
  exists,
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
  BehaviorsTreeUniqueness,
  TestUniqueness,
} from "@total-report/core-contract/tests";
import {
  childBehavior,
  likePrefixPattern,
  normalizeBehavior,
} from "../utils/behavior.js";
import {
  childCanonical,
  firstCanonicalSegment,
  formatCodeRefParent,
  normalizeCodeRef,
  resolvePackagesTreePrefix,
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

      const codeLocation = normalizeCodeRef(
        {
          language: args.language,
          codeRef: args.codeRef,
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
            name: args.name,
            parameters: args.parameters,
            externalParameters: args.externalParameters,
            startedTimestamp: args.startedTimestamp,
            finishedTimestamp: args.finishedTimestamp,
            statusId: args.statusId,
            testCaseId: args.testCaseId,
            parametersHash: args.parametersHash,
            externalParametersHash: args.externalParametersHash,
            behavior: normalizeBehavior(args.behavior),
            language: codeLocation.language,
            codeRef: codeLocation.codeRef,
            codeRefParent: codeLocation.head,
            testMethod: codeLocation.method,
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

      if (search.issueId !== undefined) {
        filters.push(
          exists(
            tx
              .select({ id: testIssues.id })
              .from(testIssues)
              .where(
                and(
                  eq(testIssues.testId, testEntities.id),
                  eq(testIssues.issueId, search.issueId),
                ),
              ),
          ),
        );
      }

      if (search.testCaseId !== undefined) {
        filters.push(eq(testEntities.testCaseId, search.testCaseId));
      }

      if (search.parametersHash !== undefined) {
        filters.push(eq(testEntities.parametersHash, search.parametersHash));
      }

      if (search.statusIds !== undefined) {
        filters.push(inArray(testEntities.statusId, search.statusIds));
      }

      if (search.externalParametersHash !== undefined) {
        filters.push(
          eq(testEntities.externalParametersHash, search.externalParametersHash),
        );
      }

      if (search.entityTypes !== undefined) {
        filters.push(inArray(testEntities.entityType, search.entityTypes));
      }

      if (search.titleContains !== undefined) {
        const escapedTitle = search.titleContains
          .replace(/%/g, "\\%")
          .replace(/_/g, "\\_");
        filters.push(ilike(testEntities.name, `%${escapedTitle}%`));
      }

      for (const attribute of search.attr ?? []) {
        filters.push(new TestAttributesDAO(tx).exists(attribute));
      }

      const uniqueness: TestUniqueness = search.uniqueness ?? "none";
      const partitionBy =
        uniqueness === "overall"
          ? sqlColumns(
              testEntities.entityType,
              testEntities.testCaseId,
              testEntities.parametersHash,
              testEntities.externalParametersHash,
            )
          : uniqueness === "params"
            ? sqlColumns(
                testEntities.entityType,
                testEntities.testCaseId,
                testEntities.parametersHash,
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
                      testEntities.testCaseId,
                      testEntities.parametersHash,
                      testEntities.externalParametersHash,
                    )})`,
                  )
                : uniqueness === "params"
                  ? countDistinct(
                      sql`(${sqlColumns(
                        testEntities.entityType,
                        testEntities.testCaseId,
                        testEntities.parametersHash,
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
          name: testEntities.name,
          parameters: testEntities.parameters,
          externalParameters: testEntities.externalParameters,
          startedTimestamp: testEntities.startedTimestamp,
          finishedTimestamp: testEntities.finishedTimestamp,
          entityType: testEntities.entityType,
          statusId: testEntities.statusId,
          testCaseId: testEntities.testCaseId,
          parametersHash: testEntities.parametersHash,
          externalParametersHash: testEntities.externalParametersHash,
          behavior: testEntities.behavior,
          language: testEntities.language,
          codeRef: testEntities.codeRef,
          codeRefParent: testEntities.codeRefParent,
          testMethod: testEntities.testMethod,
        })
        .from(testEntities)
        .where(and(...filters));

      const queryItems = () => {
        if (partitionBy !== null) {
          const subquery = tx
            .select({
              launchId: testEntities.launchId,
              id: testEntities.id,
              name: testEntities.name,
              parameters: testEntities.parameters,
              externalParameters: testEntities.externalParameters,
              startedTimestamp: testEntities.startedTimestamp,
              finishedTimestamp: testEntities.finishedTimestamp,
              entityType: testEntities.entityType,
              statusId: testEntities.statusId,
              testCaseId: testEntities.testCaseId,
              parametersHash: testEntities.parametersHash,
              externalParametersHash: testEntities.externalParametersHash,
              behavior: testEntities.behavior,
              language: testEntities.language,
              codeRef: testEntities.codeRef,
              codeRefParent: testEntities.codeRefParent,
              testMethod: testEntities.testMethod,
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
              name: subquery.name,
              parameters: subquery.parameters,
              externalParameters: subquery.externalParameters,
              startedTimestamp: subquery.startedTimestamp,
              finishedTimestamp: subquery.finishedTimestamp,
              entityType: subquery.entityType,
              statusId: subquery.statusId,
              testCaseId: subquery.testCaseId,
              parametersHash: subquery.parametersHash,
              externalParametersHash: subquery.externalParametersHash,
              behavior: subquery.behavior,
              language: subquery.language,
              codeRef: subquery.codeRef,
              codeRefParent: subquery.codeRefParent,
              testMethod: subquery.testMethod,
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
  async findBehaviors(
    search: TestEntitySearch,
    behaviorPrefixRaw: string | undefined,
    uniqueness: BehaviorsTreeUniqueness = "params",
  ): Promise<BehaviorsTreeResult> {
    const behaviorPrefix = normalizeBehavior(behaviorPrefixRaw);

    return await this.db.transaction(async (tx) => {
      const filters = buildTestEntityFilters(tx, search);
      const whereClause = filters.length > 0 ? and(...filters) : sql`true`;

      const partitionBy =
        uniqueness === "overall"
          ? sqlColumns(
              testEntities.entityType,
              testEntities.testCaseId,
              testEntities.parametersHash,
              testEntities.externalParametersHash,
            )
          : sqlColumns(
              testEntities.entityType,
              testEntities.testCaseId,
              testEntities.parametersHash,
            );

      const ranked = tx
        .select({
          id: testEntities.id,
          name: testEntities.name,
          launchId: testEntities.launchId,
          statusId: testEntities.statusId,
          entityType: testEntities.entityType,
          behavior: testEntities.behavior,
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
          name: ranked.name,
          launchId: ranked.launchId,
          statusId: ranked.statusId,
          entityType: ranked.entityType,
          behavior: ranked.behavior,
          startedTimestamp: ranked.startedTimestamp,
        })
        .from(ranked)
        .where(eq(ranked.rank, 1))
        .as("unique_business_tests");

      const leafRows = await tx
        .select({
          id: uniqueTests.id,
          name: uniqueTests.name,
          launchId: uniqueTests.launchId,
          statusId: uniqueTests.statusId,
          entityType: uniqueTests.entityType,
          behavior: uniqueTests.behavior,
          startedTimestamp: uniqueTests.startedTimestamp,
        })
        .from(uniqueTests)
        .where(eq(uniqueTests.behavior, behaviorPrefix));

      const underPrefixFilter =
        behaviorPrefix === ""
          ? ne(uniqueTests.behavior, "")
          : like(
              uniqueTests.behavior,
              likePrefixPattern(behaviorPrefix),
            );

      const descendantRows = await tx
        .select({
          behavior: uniqueTests.behavior,
          statusId: uniqueTests.statusId,
        })
        .from(uniqueTests)
        .where(underPrefixFilter);

      const branchMap = new Map<
        string,
        {
          name: string;
          behavior: string;
          statusCounts: Record<string, number>;
        }
      >();

      for (const row of descendantRows) {
        const relative =
          behaviorPrefix === ""
            ? row.behavior
            : row.behavior.slice(behaviorPrefix.length + 1);
        const segment = relative.split("/")[0];
        if (!segment) {
          continue;
        }
        const branchPath = childBehavior(behaviorPrefix, segment);
        let branch = branchMap.get(branchPath);
        if (!branch) {
          branch = {
            name: segment,
            behavior: branchPath,
            statusCounts: {},
          };
          branchMap.set(branchPath, branch);
        }
        const statusKey = row.statusId ?? "";
        branch.statusCounts[statusKey] =
          (branch.statusCounts[statusKey] ?? 0) + 1;
      }

      const branchNodes: BehaviorsTreeBranchNode[] = [...branchMap.values()]
        .sort((a, b) => a.name.localeCompare(b.name))
        .map((branch) => ({
          type: "branch" as const,
          name: branch.name,
          behavior: branch.behavior,
          statusCounts: branch.statusCounts,
          hasChildren: true,
        }));

      const attributesByTest = await attributesByTestId(
        tx,
        leafRows.map((row) => row.id),
      );
      const testNodes: BehaviorsTreeTestNode[] = leafRows
        .slice()
        .sort((a, b) => a.name.localeCompare(b.name))
        .map((row) => ({
          type: "test" as const,
          name: row.name,
          behavior: row.behavior,
          testId: row.id,
          launchId: row.launchId,
          statusId: row.statusId ?? undefined,
          entityType: row.entityType,
          startedTimestamp: row.startedTimestamp.toISOString(),
          attributes: attributesByTest.get(row.id) ?? [],
        }));

      return {
        behaviorPrefix,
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
  async findPackages(
    search: TestEntitySearch,
    codeLanguageRaw: string | undefined,
    codeRefPrefixRaw: string | undefined,
    uniqueness: BehaviorsTreeUniqueness = "params",
  ): Promise<PackagesTreeResult> {
    const catalog = await new CodeLanguagesDAO(this.db).catalog();
    const prefix = resolvePackagesTreePrefix(
      codeLanguageRaw,
      codeRefPrefixRaw,
      catalog,
    );

    return await this.db.transaction(async (tx) => {
      const filters = buildTestEntityFilters(tx, search);
      if (prefix.language !== "") {
        filters.push(eq(testEntities.language, prefix.language));
      }
      const whereClause = filters.length > 0 ? and(...filters) : sql`true`;

      const partitionBy =
        uniqueness === "overall"
          ? sqlColumns(
              testEntities.entityType,
              testEntities.testCaseId,
              testEntities.parametersHash,
              testEntities.externalParametersHash,
            )
          : sqlColumns(
              testEntities.entityType,
              testEntities.testCaseId,
              testEntities.parametersHash,
            );

      const ranked = tx
        .select({
          id: testEntities.id,
          name: testEntities.name,
          launchId: testEntities.launchId,
          statusId: testEntities.statusId,
          entityType: testEntities.entityType,
          language: testEntities.language,
          codeRef: testEntities.codeRef,
          codeRefParent: testEntities.codeRefParent,
          testMethod: testEntities.testMethod,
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
          name: ranked.name,
          launchId: ranked.launchId,
          statusId: ranked.statusId,
          entityType: ranked.entityType,
          language: ranked.language,
          codeRef: ranked.codeRef,
          codeRefParent: ranked.codeRefParent,
          testMethod: ranked.testMethod,
          startedTimestamp: ranked.startedTimestamp,
        })
        .from(ranked)
        .where(eq(ranked.rank, 1))
        .as("unique_code_tests");

      if (prefix.language === "") {
        const rows = await tx
          .select({
            id: uniqueTests.id,
            name: uniqueTests.name,
            launchId: uniqueTests.launchId,
            statusId: uniqueTests.statusId,
            entityType: uniqueTests.entityType,
            language: uniqueTests.language,
            codeRef: uniqueTests.codeRef,
            startedTimestamp: uniqueTests.startedTimestamp,
          })
          .from(uniqueTests);
        const attributesByTest = await attributesByTestId(
          tx,
          rows.filter((row) => row.language === "").map((row) => row.id),
        );

        return {
          language: "",
          codeRefPrefix: "",
          nodes: codeTreeRootNodes(rows, attributesByTest),
        };
      }

      const leafRows = await tx
        .select({
          id: uniqueTests.id,
          name: uniqueTests.name,
          launchId: uniqueTests.launchId,
          statusId: uniqueTests.statusId,
          entityType: uniqueTests.entityType,
          language: uniqueTests.language,
          codeRef: uniqueTests.codeRef,
          testMethod: uniqueTests.testMethod,
          startedTimestamp: uniqueTests.startedTimestamp,
        })
        .from(uniqueTests)
        .where(eq(uniqueTests.codeRefParent, prefix.head));

      const underPrefixFilter =
        prefix.head === ""
          ? ne(uniqueTests.codeRefParent, "")
          : like(uniqueTests.codeRefParent, likePrefixPattern(prefix.head));

      const descendantRows = await tx
        .select({
          codeRefParent: uniqueTests.codeRefParent,
          statusId: uniqueTests.statusId,
        })
        .from(uniqueTests)
        .where(underPrefixFilter);

      const branchMap = new Map<
        string,
        {
          name: string;
          codeRef: string;
          statusCounts: Record<string, number>;
        }
      >();

      for (const row of descendantRows) {
        const relative =
          prefix.head === ""
            ? row.codeRefParent
            : row.codeRefParent.slice(prefix.head.length + 1);
        const segment = firstCanonicalSegment(relative);
        if (!segment) {
          continue;
        }
        const branchPath = childCanonical(prefix.head, segment);
        let branch = branchMap.get(branchPath);
        if (!branch) {
          branch = {
            name: segment,
            codeRef: formatCodeRefParent(
              prefix.language,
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

      const language = prefix.language;
      const branchNodes: PackagesTreeBranchNode[] = [...branchMap.values()]
        .sort((a, b) => a.name.localeCompare(b.name))
        .map((branch) => ({
          type: "branch" as const,
          name: branch.name,
          language: language,
          codeRef: branch.codeRef,
          statusCounts: branch.statusCounts,
          hasChildren: true,
        }));

      const attributesByTest = await attributesByTestId(
        tx,
        leafRows.map((row) => row.id),
      );
      const testNodes: PackagesTreeTestNode[] = leafRows
        .slice()
        .sort((a, b) =>
          (a.testMethod || a.name).localeCompare(b.testMethod || b.name),
        )
        .map((row) => ({
          type: "test" as const,
          name: row.testMethod || row.name,
          language: language,
          codeRef: row.codeRef,
          testId: row.id,
          launchId: row.launchId,
          statusId: row.statusId ?? undefined,
          entityType: row.entityType,
          startedTimestamp: row.startedTimestamp.toISOString(),
          attributes: attributesByTest.get(row.id) ?? [],
        }));

      return {
        language: language,
        codeRefPrefix: prefix.display,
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
    name: string;
    launchId: string;
    statusId: string | null;
    entityType: "beforeTest" | "test" | "afterTest";
    language: string;
    codeRef: string;
    startedTimestamp: Date;
  }[],
  attributesByTest: Map<string, Attribute[]>,
): (PackagesTreeBranchNode | PackagesTreeTestNode)[] => {
  const branches = new Map<string, { statusCounts: Record<string, number> }>();

  for (const row of rows) {
    if (row.language === "") {
      continue;
    }
    let branch = branches.get(row.language);
    if (!branch) {
      branch = { statusCounts: {} };
      branches.set(row.language, branch);
    }
    const statusKey = row.statusId ?? "";
    branch.statusCounts[statusKey] = (branch.statusCounts[statusKey] ?? 0) + 1;
  }

  const branchNodes: PackagesTreeBranchNode[] = [...branches.entries()]
    .sort(([left], [right]) => left.localeCompare(right))
    .map(([language, branch]) => ({
      type: "branch" as const,
      name: language,
      language: language,
      codeRef: "",
      statusCounts: branch.statusCounts,
      hasChildren: true,
    }));

  const testNodes: PackagesTreeTestNode[] = rows
    .filter((row) => row.language === "")
    .sort((a, b) => a.name.localeCompare(b.name))
    .map((row) => ({
      type: "test" as const,
      name: row.name,
      language: "",
      codeRef: "",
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

  if (search.testCaseId !== undefined) {
    filters.push(eq(testEntities.testCaseId, search.testCaseId));
  }

  if (search.parametersHash !== undefined) {
    filters.push(eq(testEntities.parametersHash, search.parametersHash));
  }

  if (search.statusIds !== undefined) {
    filters.push(inArray(testEntities.statusId, search.statusIds));
  }

  if (search.externalParametersHash !== undefined) {
    filters.push(
      eq(testEntities.externalParametersHash, search.externalParametersHash),
    );
  }

  if (search.entityTypes !== undefined) {
    filters.push(inArray(testEntities.entityType, search.entityTypes));
  }

  if (search.titleContains !== undefined) {
    const escapedTitle = search.titleContains
      .replace(/%/g, "\\%")
      .replace(/_/g, "\\_");
    filters.push(ilike(testEntities.name, `%${escapedTitle}%`));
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
          name: testEntities.name,
          startedTimestamp: testEntities.startedTimestamp,
          finishedTimestamp: testEntities.finishedTimestamp,
          entityType: testEntities.entityType,
          statusId: testEntities.statusId,
          testCaseId: testEntities.testCaseId,
          parametersHash: testEntities.parametersHash,
          externalParametersHash: testEntities.externalParametersHash,
          repeatCounter: sql`ROW_NUMBER() over (partition by ${sqlColumns(
            testEntities.entityType,
            testEntities.externalParametersHash,
            testEntities.testCaseId,
            testEntities.parametersHash,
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
        name: testEntities.name,
        startedTimestamp: testEntities.startedTimestamp,
        finishedTimestamp: testEntities.finishedTimestamp,
        entityType: testEntities.entityType,
        statusId: testEntities.statusId,
        testCaseId: testEntities.testCaseId,
        parametersHash: testEntities.parametersHash,
        externalParametersHash: testEntities.externalParametersHash,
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
  name: string;
  entityType: "beforeTest" | "test" | "afterTest";
  startedTimestamp: Date;
  finishedTimestamp?: Date;
  statusId?: string;
  parameters?: {
    name: string;
    type: string;
    value: string | null;
  }[];
  externalParameters?: {
    name: string;
    type: string;
    value: string | null;
  }[];
  testCaseId: string;
  parametersHash: string;
  externalParametersHash: string;
  attributes?: Attribute[];
  behavior?: string;
  /** Notation family. The original path is stored as sent. */
  language?: string;
  /** Original path. Split into a head and a method on write. */
  codeRef?: string;
};

export type TestEntity = ReplaceNullWithUndefined<TestsRow> & {
  attributes: Attribute[];
};

export type PatchTest = {
  id: string;
  name?: string;
  startedTimestamp?: Date;
  finishedTimestamp?: Date | null;
  statusId?: string | null;
  attributes?: Attribute[];
  behavior?: string;
  /** Notation family. The original path is stored as sent. */
  language?: string;
  /** Original path. Split into a head and a method on write. */
  codeRef?: string;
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
    name: testRow.name,
    startedTimestamp: testRow.startedTimestamp,
    finishedTimestamp: testRow.finishedTimestamp ?? undefined,
    statusId: testRow.statusId ?? undefined,
    parameters: testRow.parameters ?? undefined,
    externalParameters: testRow.externalParameters ?? undefined,
    testCaseId: testRow.testCaseId,
    parametersHash: testRow.parametersHash,
    externalParametersHash: testRow.externalParametersHash,
    behavior: testRow.behavior,
    language: testRow.language,
    codeRef: testRow.codeRef,
    codeRefParent: testRow.codeRefParent,
    testMethod: testRow.testMethod,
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
    name: args.name,
    startedTimestamp: args.startedTimestamp,
    finishedTimestamp: args.finishedTimestamp,
    statusId: args.statusId,
    behavior:
      args.behavior !== undefined
        ? normalizeBehavior(args.behavior)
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
    name: firstNotUndefined(args.patch.name, args.row.name),
    parameters: args.row.parameters,
    externalParameters: args.row.externalParameters,
    startedTimestamp: firstNotUndefined(
      args.patch.startedTimestamp,
      args.row.startedTimestamp,
    ),
    finishedTimestamp: firstNotUndefined(
      args.patch.finishedTimestamp,
      args.row.finishedTimestamp,
    ),
    statusId: firstNotUndefined(args.patch.statusId, args.row.statusId),
    testCaseId: args.row.testCaseId,
    parametersHash: args.row.parametersHash,
    externalParametersHash: args.row.externalParametersHash,
    behavior: firstNotUndefined(
      args.patch.behavior,
      args.row.behavior,
    ),
    language: firstNotUndefined(
      args.patch.language,
      args.row.language,
    ),
    codeRef: firstNotUndefined(args.patch.codeRef, args.row.codeRef),
    codeRefParent: firstNotUndefined(args.patch.codeRefParent, args.row.codeRefParent),
    testMethod: firstNotUndefined(args.patch.testMethod, args.row.testMethod),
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
  name: string | undefined;
  startedTimestamp: Date | undefined;
  finishedTimestamp: Date | null | undefined;
  statusId: string | null | undefined;
  behavior: string | undefined;
  language?: string;
  codeRef?: string;
  codeRefParent?: string;
  testMethod?: string;
};

export type BehaviorsTreeBranchNode = {
  type: "branch";
  name: string;
  behavior: string;
  statusCounts: Record<string, number>;
  hasChildren: boolean;
};

export type BehaviorsTreeTestNode = {
  type: "test";
  name: string;
  behavior: string;
  testId: string;
  launchId: string;
  statusId?: string;
  entityType: "beforeTest" | "test" | "afterTest";
  startedTimestamp: string;
  attributes: Attribute[];
};

export type BehaviorsTreeResult = {
  behaviorPrefix: string;
  nodes: (BehaviorsTreeBranchNode | BehaviorsTreeTestNode)[];
};

export type PackagesTreeBranchNode = {
  type: "branch";
  name: string;
  language: string;
  codeRef: string;
  statusCounts: Record<string, number>;
  hasChildren: boolean;
};

export type PackagesTreeTestNode = {
  type: "test";
  name: string;
  language: string;
  codeRef: string;
  testId: string;
  launchId: string;
  statusId?: string;
  entityType: "beforeTest" | "test" | "afterTest";
  startedTimestamp: string;
  attributes: Attribute[];
};

export type PackagesTreeResult = {
  language: string;
  codeRefPrefix: string;
  nodes: (PackagesTreeBranchNode | PackagesTreeTestNode)[];
};

export type TestStepRowUpdateableFields = {
  name: string | undefined;
  createdTimestamp: Date | undefined;
  startedTimestamp: Date | null | undefined;
  finishedTimestamp: Date | null | undefined;
  isSuccessful: boolean | null | undefined;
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
  issueId?: string;
  testCaseId?: string;
  parametersHash?: string;
  statusIds?: string[];
  externalParametersHash?: string;
  uniqueness?: TestUniqueness;
  titleContains?: string;
  attr?: Attribute[];
};

type TestEntityRow = {
  launchId: string;
  id: string;
  name: string;
  parameters:
    | {
        name: string;
        type: string;
        value: string | null;
      }[]
    | null;
  externalParameters:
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
  testCaseId: string;
  parametersHash: string;
  externalParametersHash: string;
  behavior: string;
  language: string;
  codeRef: string;
  codeRefParent: string;
  testMethod: string;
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
    name: row.name,
    parameters: row.parameters ?? undefined,
    externalParameters: row.externalParameters ?? undefined,
    startedTimestamp: row.startedTimestamp,
    finishedTimestamp: row.finishedTimestamp ?? undefined,
    statusId: row.statusId ?? undefined,
    testCaseId: row.testCaseId,
    parametersHash: row.parametersHash,
    externalParametersHash: row.externalParametersHash,
    behavior: row.behavior,
    language: row.language,
    codeRef: row.codeRef,
    codeRefParent: row.codeRefParent,
    testMethod: row.testMethod,
    attributes,
  };
};
