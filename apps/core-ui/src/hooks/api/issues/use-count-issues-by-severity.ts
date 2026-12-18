import { countIssuesBySeverityOptions } from '@total-report/core-contract/client/react-query';
import { client } from '@/lib/api-client.js';
import { useApiQuery } from '@/lib/use-api-query.js';

export const useCountIssuesBySeverity = ({
  launchId,
  enabled,
}: CountIssuesBySeverityParams) => {
  return useApiQuery({
    ...countIssuesBySeverityOptions({
      client,
      query: { launchId },
    }),
    enabled: enabled !== false && launchId.length > 0,
  });
};

export type CountIssuesBySeverityParams = {
  launchId: string;
  enabled?: boolean;
};
