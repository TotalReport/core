import { requireUserId } from "../utils/route-handler.js";
import { auditResponse } from "../utils/audit.js";
import type {
  CountIssuesBySeverityData,
  FindIssuesData,
  FindTestIssuesData,
  PatchIssueData,
  PatchTestIssueData,
  ReadIssueData,
  ReportTestIssueData,
} from "@total-report/core-contract/client/types";
import { PAGINATION_DEFAULTS } from "@total-report/core-contract/defaults";
import {
  IssuesDAO,
  ISSUE_SEVERITIES,
  type IssueEntity,
  type IssueSeverity,
  type TestIssueEntity,
} from "../db/issues.js";
import { ValidationError } from "../errors/errors.js";
import { toOptionalDate } from "../utils/dates.js";
import type { RouteHandler } from "../utils/route-handler.js";

export const reportTestIssueRoute: RouteHandler<ReportTestIssueData> = async ({
  body,
  userId,
}) => {
  const result = await new IssuesDAO().report({
    testId: body.testId,
    issueId: body.issueId,
    name: body.name,
    url: body.url,
    status: body.status,
    updatedTimestamp: new Date(body.updatedTimestamp),
    closedTimestamp: toOptionalDate(body.closedTimestamp),
    description: body.description,
    severity: toSeverity(body.severity),
  }, requireUserId(userId));
  return {
    status: result.created ? 201 : 200,
    body: toTestIssue(result.row),
  };
};

export const findIssuesRoute: RouteHandler<FindIssuesData> = async ({
  query,
}) => {
  const data = await new IssuesDAO().findIssues({
    savedFilterId: query.savedFilterId,
    limit: query.limit ?? PAGINATION_DEFAULTS.limit,
    offset: query.offset ?? PAGINATION_DEFAULTS.offset,
    id: query.id,
    nameContains: query["name~cnt"],
    closed: query.closed,
    severity: query.severity,
    launchId: query.launchId,
  });
  return {
    status: 200,
    body: {
      items: data.items.map(toIssue),
      pagination: data.pagination,
    },
  };
};

export const countIssuesBySeverityRoute: RouteHandler<
  CountIssuesBySeverityData
> = async ({ query }) => {
  const items = await new IssuesDAO().countBySeverity(query.launchId);
  return { status: 200, body: { items } };
};

export const readIssueRoute: RouteHandler<ReadIssueData> = async ({
  params,
}) => {
  const issue = await new IssuesDAO().findIssueById(params.id);
  if (issue === undefined) {
    return { status: 404, body: {} };
  }
  return { status: 200, body: toIssueDetail(issue) };
};

export const patchIssueRoute: RouteHandler<PatchIssueData> = async ({
  params,
  body,
  userId,
}) => {
  const issue = await new IssuesDAO().patchIssue({
    id: params.id,
    name: body.name,
    url: body.url,
    description: body.description,
    closedTimestamp:
      body.closedTimestamp === undefined
        ? undefined
        : toOptionalDate(body.closedTimestamp),
    severity:
      body.severity === undefined ? undefined : toSeverity(body.severity),
  }, requireUserId(userId));
  if (issue === undefined) {
    return { status: 404, body: {} };
  }
  return { status: 200, body: toIssueDetail(issue) };
};

export const findTestIssuesRoute: RouteHandler<FindTestIssuesData> = async ({
  query,
}) => {
  const data = await new IssuesDAO().findTestIssues({
    limit: query.limit ?? PAGINATION_DEFAULTS.limit,
    offset: query.offset ?? PAGINATION_DEFAULTS.offset,
    testId: query.testId,
    issueId: query.issueId,
    status: query.status,
  });
  return {
    status: 200,
    body: {
      items: data.items.map(toTestIssue),
      pagination: data.pagination,
    },
  };
};

export const patchTestIssueRoute: RouteHandler<PatchTestIssueData> = async ({
  params,
  body,
  userId,
}) => {
  const row = await new IssuesDAO().patchTestIssue(params.id, body.status, requireUserId(userId));
  if (row === undefined) {
    return { status: 404, body: {} };
  }
  return { status: 200, body: toTestIssue(row) };
};

const toIssue = (issue: IssueEntity) => ({
  id: issue.id,
  name: issue.name,
  url: issue.url,
  severity: issue.severity,
  closedTimestamp: issue.closedTimestamp?.toISOString() ?? null,
  ...auditResponse(issue),
  reproducedCount: issue.reproducedCount,
  reproducedWhileClosedCount: issue.reproducedWhileClosedCount,
  notReproducedCount: issue.notReproducedCount,
  unknownCount: issue.unknownCount,
});

const toIssueDetail = (issue: IssueEntity) => ({
  ...toIssue(issue),
  description: issue.description,
});

const toSeverity = (value: unknown): IssueSeverity | null => {
  if (value == null) {
    return null;
  }
  if (
    typeof value === "string" &&
    ISSUE_SEVERITIES.some((severity) => severity === value)
  ) {
    return value as IssueSeverity;
  }
  throw new ValidationError("Invalid severity.");
};

const toTestIssue = (row: TestIssueEntity) => ({
  id: row.id,
  issueId: row.issueId,
  name: row.name,
  url: row.url,
  description: row.description,
  severity: row.severity,
  closedTimestamp: row.closedTimestamp?.toISOString() ?? null,
  ...auditResponse(row),
  status: row.status,
  testId: row.testId,
  launchId: row.launchId,
  testCaseId: row.testCaseId,
  testName: row.testName,
  testStartedTimestamp: row.testStartedTimestamp.toISOString(),
});
