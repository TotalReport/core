import type { FindIssuesResponse } from '@total-report/core-contract/client';
import { findIssuesOptions } from '@total-report/core-contract/client/react-query';
import { client } from '@/lib/api-client.js';
import type { IssueSeverity } from '@/lib/issues.js';
import { useApiQuery } from '@/lib/use-api-query.js';

export const useFindIssues = ({
  pagination,
  filters,
  enabled,
}: FindIssuesParams) => {
  return useApiQuery({
    ...findIssuesOptions({
      client,
      query: {
        offset: pagination.offset,
        limit: pagination.limit,
        'name~cnt': filters.nameContains,
        id: filters.id,
        closed: filters.closed,
        severity: filters.severity,
        launchId: filters.launchId,
        savedFilterId: filters.savedFilterId,
      },
    }),
    enabled: enabled !== false,
  });
};

export type FindIssuesParams = {
  filters: {
    nameContains?: string;
    id?: string;
    closed?: boolean;
    severity?: IssueSeverity;
    launchId?: string;
    savedFilterId?: string;
  };
  pagination: {
    offset: number;
    limit: number;
  };
  enabled?: boolean;
};

export type IssueListItem = FindIssuesResponse['items'][0];
