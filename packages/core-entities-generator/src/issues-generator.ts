import type {
  ReportTestIssueData,
  ReportTestIssueResponse,
} from "@total-report/core-contract/client";
import { toIso } from "./date-json.js";
import { ClientType } from "./types.js";

type ReportBody = NonNullable<ReportTestIssueData["body"]>;

export class IssuesGenerator {
  client: ClientType;

  constructor(client: ClientType) {
    this.client = client;
  }

  async report(
    args: GenerateTestIssueArgs,
  ): Promise<ReportTestIssueResponse> {
    const response = await this.client.reportTestIssue({
      body: {
        testId: args.testId,
        issueId: args.issueId,
        name: args.name,
        url: args.url,
        status: args.status,
        updatedTimestamp: toIso(args.updatedTimestamp)!,
        closedTimestamp: toIso(args.closedTimestamp) ?? null,
        description: args.description ?? null,
        severity: args.severity ?? null,
      },
    });
    if (response.status !== 201 && response.status !== 200) {
      throw new Error(
        `Failed to report test issue. Server response status ${response.status} body ${JSON.stringify(response.body)}`,
      );
    }
    return response.body as ReportTestIssueResponse;
  }
}

export type GenerateTestIssueArgs = {
  testId: string;
  issueId: string;
  name: string;
  url: string;
  status: ReportBody["status"];
  updatedTimestamp: Date | string;
  closedTimestamp?: Date | string | null;
  description?: string | null;
  severity?: ReportBody["severity"];
};
