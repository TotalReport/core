import type { IssueReportStatus } from '@total-report/core-contract/client';
import { findTestIssuesOptions } from '@total-report/core-contract/client/react-query';
import { client } from '@/lib/api-client.js';
import { useApiQuery } from '@/lib/use-api-query.js';

export const useFindTestIssues = ({
  filters,
  pagination,
  enabled,
}: FindTestIssuesParams) => {
  return useApiQuery({
    ...findTestIssuesOptions({
      client,
      query: {
        testId: filters.testId,
        issueId: filters.issueId,
        status: filters.status,
        limit: pagination?.limit ?? 100,
        offset: pagination?.offset ?? 0,
      },
    }),
    enabled: enabled !== false,
  });
};

export type FindTestIssuesParams = {
  filters: {
    testId?: string;
    issueId?: string;
    status?: IssueReportStatus;
  };
  pagination?: {
    limit: number;
    offset: number;
  };
  enabled?: boolean;
};
