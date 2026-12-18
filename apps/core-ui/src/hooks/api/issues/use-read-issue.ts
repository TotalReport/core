import { readIssueOptions } from '@total-report/core-contract/client/react-query';
import { client } from '@/lib/api-client.js';
import { useApiQuery } from '@/lib/use-api-query.js';

export const useReadIssue = ({ issueId, enabled }: ReadIssueParams) => {
  return useApiQuery({
    ...readIssueOptions({
      client,
      path: { id: issueId },
    }),
    enabled: enabled !== false && issueId.length > 0,
  });
};

export type ReadIssueParams = {
  issueId: string;
  enabled?: boolean;
};
