import { creationAudit, updateAudit, type AuditFields } from "./audit.js";
import { randomUUID } from "node:crypto";
import {
  issues,
  testEntities,
  testIssues,
} from "@total-report/core-schema/schema";
import {
  and,
  asc,
  count,
  desc,
  eq,
  ilike,
  isNotNull,
  isNull,
  sql,
} from "drizzle-orm";
import { NodePgQueryResultHKT } from "drizzle-orm/node-postgres/session";
import { PgDatabase } from "drizzle-orm/pg-core/db";
import { NotFoundError } from "../errors/errors.js";
import { loadSavedFilterCriteria } from "./saved-filters.js";
import { idsCondition } from "./sql-helpers.js";
import { db as defaultDB } from "./setup.js";

export const ISSUE_SEVERITIES = [
  "blocker",
  "critical",
  "normal",
  "minor",
  "trivial",
] as const;

export type IssueSeverity = (typeof ISSUE_SEVERITIES)[number];
export type IssueReportStatus = "reproduced" | "notReproduced" | "unknown";

export type IssueSnapshot = {
  id: string;
  name: string;
  url: string;
  description: string | null;
  severity: IssueSeverity | null;
  closedTimestamp: Date | null;
  updatedTimestamp: Date;
  createdTimestamp: Date;
};

export type IssueCounts = {
  reproducedCount: number;
  reproducedWhileClosedCount: number;
  notReproducedCount: number;
  unknownCount: number;
};

export type IssueEntity = IssueSnapshot & IssueCounts & AuditFields;

export type TestIssueEntity = IssueSnapshot & AuditFields & {
  id: string;
  issueId: string;
  status: IssueReportStatus;
  testId: string;
  launchId: string;
  testCaseId: string;
  testName: string;
  testStartedTimestamp: Date;
};

const SEVERITY_ORDER: Array<IssueSeverity | null> = [
  ...ISSUE_SEVERITIES,
  null,
];

export class IssuesDAO {
  db: PgDatabase<NodePgQueryResultHKT, Record<string, unknown>>;

  constructor(
    db: PgDatabase<NodePgQueryResultHKT, Record<string, unknown>> = defaultDB,
  ) {
    this.db = db;
  }

  async report(args: ReportTestIssue, userId: number): Promise<{
    created: boolean;
    row: TestIssueEntity;
  }> {
    const description = args.description === "" ? null : args.description;

    return await this.db.transaction(async (tx) => {
      const test = await tx
        .select({
          id: testEntities.id,
          launchId: testEntities.launchId,
          testCaseId: testEntities.testCaseId,
          name: testEntities.name,
          startedTimestamp: testEntities.startedTimestamp,
        })
        .from(testEntities)
        .where(eq(testEntities.id, args.testId))
        .then((rows) => rows[0]);

      if (test === undefined) {
        throw new NotFoundError(`Test with id ${args.testId} is not found.`);
      }

      const current = await tx
        .select()
        .from(issues)
        .where(eq(issues.id, args.issueId))
        .then((rows) => rows[0]);

      const snapshot = {
        name: args.name,
        url: args.url,
        description,
        severity: args.severity,
        closedTimestamp: args.closedTimestamp,
        updatedTimestamp: args.updatedTimestamp,
      };

      if (current === undefined) {
        await tx.insert(issues).values({
          id: args.issueId,
          ...snapshot,
          createdTimestamp: new Date(),
          createdByUserId: userId,
          updatedByUserId: userId,
        });
      } else if (args.updatedTimestamp > current.updatedTimestamp) {
        await tx
          .update(issues)
          .set({ ...snapshot, updatedByUserId: userId })
          .where(eq(issues.id, args.issueId));
      }

      const existing = await tx
        .select({ id: testIssues.id, status: testIssues.status })
        .from(testIssues)
        .where(
          and(
            eq(testIssues.testId, args.testId),
            eq(testIssues.issueId, args.issueId),
          ),
        )
        .then((rows) => rows[0]);

      let created = false;
      let rowId: string;
      if (existing === undefined) {
        rowId = randomUUID();
        created = true;
        await tx.insert(testIssues).values({
          id: rowId,
          issueId: args.issueId,
          testId: args.testId,
          status: args.status,
          ...creationAudit(userId),
        });
      } else {
        rowId = existing.id;
        if (existing.status !== args.status) {
          await tx
            .update(testIssues)
            .set({ status: args.status, ...updateAudit(userId) })
            .where(eq(testIssues.id, rowId));
        }
      }

      const row = await new IssuesDAO(tx).findTestIssueById(rowId);
      return { created, row: row! };
    });
  }

  async patchIssue(args: PatchIssue, userId: number): Promise<IssueEntity | undefined> {
    const current = await this.db
      .select({ id: issues.id })
      .from(issues)
      .where(eq(issues.id, args.id))
      .then((rows) => rows[0]);
    if (current === undefined) {
      return undefined;
    }

    if (
      args.name === undefined &&
      args.url === undefined &&
      args.description === undefined &&
      args.closedTimestamp === undefined &&
      args.severity === undefined
    ) {
      return this.findIssueById(args.id);
    }

    const description =
      args.description === undefined
        ? undefined
        : args.description === ""
          ? null
          : args.description;

    await this.db
      .update(issues)
      .set({
        ...(args.name !== undefined ? { name: args.name } : {}),
        ...(args.url !== undefined ? { url: args.url } : {}),
        ...(description !== undefined ? { description } : {}),
        ...(args.closedTimestamp !== undefined
          ? { closedTimestamp: args.closedTimestamp }
          : {}),
        ...(args.severity !== undefined ? { severity: args.severity } : {}),
        ...updateAudit(userId),
      })
      .where(eq(issues.id, args.id));

    return this.findIssueById(args.id);
  }

  async patchTestIssue(
    id: string,
    status: IssueReportStatus,
    userId: number,
  ): Promise<TestIssueEntity | undefined> {
    const current = await this.findTestIssueById(id);
    if (current === undefined) {
      return undefined;
    }
    if (current.status === status) {
      return current;
    }
    const updated = await this.db
      .update(testIssues)
      .set({ status, ...updateAudit(userId) })
      .where(eq(testIssues.id, id))
      .returning({ id: testIssues.id });
    if (updated.length === 0) {
      return undefined;
    }
    return this.findTestIssueById(id);
  }

  async findIssueById(id: string): Promise<IssueEntity | undefined> {
    const page = await this.findIssues({
      limit: 1,
      offset: 0,
      id,
    });
    return page.items[0];
  }

  async findIssues(params: FindIssues): Promise<{
    items: IssueEntity[];
    pagination: { total: number; limit: number; offset: number };
  }> {
    let where = issueFilters(params);
    if (params.savedFilterId !== undefined) {
      const criteria = await loadSavedFilterCriteria(
        this.db,
        params.savedFilterId,
        "issues",
      );
      where = and(
        where,
        criteria.ids !== undefined
          ? idsCondition(issues.id, criteria.ids, "text")
          : undefined,
        issueFilters({
          nameContains: criteria["name~cnt"],
          closed: criteria.closed,
          severity: criteria.severity,
          launchId: criteria.launchId,
        }),
      );
    }
    const total = await this.db
      .select({ total: count() })
      .from(issues)
      .where(where)
      .then((rows) => Number(rows[0]?.total ?? 0));

    const rows = await this.db
      .select({
        id: issues.id,
        name: issues.name,
        url: issues.url,
        description: issues.description,
        severity: issues.severity,
        closedTimestamp: issues.closedTimestamp,
        updatedTimestamp: issues.updatedTimestamp,
        createdTimestamp: issues.createdTimestamp,
        createdByUserId: issues.createdByUserId,
        updatedByUserId: issues.updatedByUserId,
        reproducedCount: statusCount("reproduced"),
        notReproducedCount: statusCount("notReproduced"),
        unknownCount: statusCount("unknown"),
        reproducedWhileClosedCount: sql<number>`count(*) filter (where ${testIssues.status} = 'reproduced' and ${issues.closedTimestamp} is not null and ${testEntities.startedTimestamp} >= ${issues.closedTimestamp})`.mapWith(
          Number,
        ),
      })
      .from(issues)
      .leftJoin(testIssues, eq(testIssues.issueId, issues.id))
      .leftJoin(testEntities, eq(testEntities.id, testIssues.testId))
      .where(where)
      .groupBy(issues.id)
      .orderBy(desc(issues.updatedTimestamp), asc(issues.id))
      .limit(params.limit)
      .offset(params.offset);

    return {
      items: rows.map((row) => ({
        id: row.id,
        name: row.name,
        url: row.url,
        description: row.description,
        severity: row.severity,
        closedTimestamp: row.closedTimestamp,
        updatedTimestamp: row.updatedTimestamp,
        createdTimestamp: row.createdTimestamp,
        createdByUserId: row.createdByUserId,
        updatedByUserId: row.updatedByUserId,
        reproducedCount: row.reproducedCount,
        reproducedWhileClosedCount: row.reproducedWhileClosedCount,
        notReproducedCount: row.notReproducedCount,
        unknownCount: row.unknownCount,
      })),
      pagination: {
        total,
        limit: params.limit,
        offset: params.offset,
      },
    };
  }

  async countBySeverity(
    launchId: string,
  ): Promise<
    Array<{
      severity: IssueSeverity | null;
      count: number;
      reproducedWhileClosedCount: number;
    }>
  > {
    const rows = await this.db
      .select({
        severity: issues.severity,
        count: sql<number>`count(distinct ${issues.id})`.mapWith(Number),
        reproducedWhileClosedCount: sql<number>`count(distinct ${issues.id}) filter (where ${issues.closedTimestamp} is not null and ${testEntities.startedTimestamp} >= ${issues.closedTimestamp})`.mapWith(
          Number,
        ),
      })
      .from(issues)
      .innerJoin(testIssues, eq(testIssues.issueId, issues.id))
      .innerJoin(testEntities, eq(testEntities.id, testIssues.testId))
      .where(
        and(
          eq(testEntities.launchId, launchId),
          eq(testIssues.status, "reproduced"),
        ),
      )
      .groupBy(issues.severity);

    return SEVERITY_ORDER.flatMap((severity) => {
      const row = rows.find((item) => item.severity === severity);
      if (row === undefined) {
        return [];
      }
      return [
        {
          severity,
          count: row.count,
          reproducedWhileClosedCount: row.reproducedWhileClosedCount,
        },
      ];
    });
  }

  async findTestIssues(params: FindTestIssues): Promise<{
    items: TestIssueEntity[];
    pagination: { total: number; limit: number; offset: number };
  }> {
    const filters = [];
    if (params.testId !== undefined) {
      filters.push(eq(testIssues.testId, params.testId));
    }
    if (params.issueId !== undefined) {
      filters.push(eq(testIssues.issueId, params.issueId));
    }
    if (params.status !== undefined) {
      filters.push(eq(testIssues.status, params.status));
    }
    const where = filters.length > 0 ? and(...filters) : undefined;

    const total = await this.db
      .select({ total: count() })
      .from(testIssues)
      .where(where)
      .then((rows) => Number(rows[0]?.total ?? 0));

    const rows = await this.db
      .select(testIssueSelection())
      .from(testIssues)
      .innerJoin(issues, eq(issues.id, testIssues.issueId))
      .innerJoin(testEntities, eq(testEntities.id, testIssues.testId))
      .where(where)
      .orderBy(desc(testEntities.startedTimestamp), asc(testIssues.id))
      .limit(params.limit)
      .offset(params.offset);

    return {
      items: rows,
      pagination: {
        total,
        limit: params.limit,
        offset: params.offset,
      },
    };
  }

  async findTestIssueById(id: string): Promise<TestIssueEntity | undefined> {
    return await this.db
      .select(testIssueSelection())
      .from(testIssues)
      .innerJoin(issues, eq(issues.id, testIssues.issueId))
      .innerJoin(testEntities, eq(testEntities.id, testIssues.testId))
      .where(eq(testIssues.id, id))
      .then((rows) => rows[0]);
  }
}

const statusCount = (status: IssueReportStatus) =>
  sql<number>`count(*) filter (where ${testIssues.status} = ${status})`.mapWith(
    Number,
  );

const issueFilters = (params: Omit<FindIssues, "limit" | "offset">) => {
  const filters = [];
  if (params.id !== undefined) {
    filters.push(eq(issues.id, params.id));
  }
  if (params.nameContains !== undefined && params.nameContains.length > 0) {
    const escaped = params.nameContains.replace(/[\\%_]/g, "\\$&");
    filters.push(ilike(issues.name, `%${escaped}%`));
  }
  if (params.closed === true) {
    filters.push(isNotNull(issues.closedTimestamp));
  }
  if (params.closed === false) {
    filters.push(isNull(issues.closedTimestamp));
  }
  if (params.severity !== undefined) {
    filters.push(eq(issues.severity, params.severity));
  }
  if (params.launchId !== undefined) {
    filters.push(
      sql`exists (
        select 1
        from ${testIssues}
        inner join ${testEntities} on ${testEntities.id} = ${testIssues.testId}
        where ${testIssues.issueId} = ${issues.id}
          and ${testIssues.status} = 'reproduced'
          and ${testEntities.launchId} = ${params.launchId}
      )`,
    );
  }
  return filters.length > 0 ? and(...filters) : undefined;
};

const testIssueSelection = () => ({
  id: testIssues.id,
  issueId: testIssues.issueId,
  status: testIssues.status,
  testId: testIssues.testId,
  name: issues.name,
  url: issues.url,
  description: issues.description,
  severity: issues.severity,
  closedTimestamp: issues.closedTimestamp,
  updatedTimestamp: testIssues.updatedTimestamp,
  createdTimestamp: testIssues.createdTimestamp,
  createdByUserId: testIssues.createdByUserId,
  updatedByUserId: testIssues.updatedByUserId,
  launchId: testEntities.launchId,
  testCaseId: testEntities.testCaseId,
  testName: testEntities.name,
  testStartedTimestamp: testEntities.startedTimestamp,
});

type ReportTestIssue = {
  testId: string;
  issueId: string;
  name: string;
  url: string;
  status: IssueReportStatus;
  updatedTimestamp: Date;
  closedTimestamp: Date | null;
  description: string | null;
  severity: IssueSeverity | null;
};

type PatchIssue = {
  id: string;
  name?: string;
  url?: string;
  description?: string | null;
  closedTimestamp?: Date | null;
  severity?: IssueSeverity | null;
};

type FindIssues = {
  savedFilterId?: string;
  limit: number;
  offset: number;
  id?: string;
  nameContains?: string;
  closed?: boolean;
  severity?: IssueSeverity;
  launchId?: string;
};

type FindTestIssues = {
  limit: number;
  offset: number;
  testId?: string;
  issueId?: string;
  status?: IssueReportStatus;
};
