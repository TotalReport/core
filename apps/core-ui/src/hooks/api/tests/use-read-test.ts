import { readTestOptions } from '@total-report/core-contract/client/react-query';
import { client } from '@/lib/api-client.js';
import { useApiQuery } from '@/lib/use-api-query.js';

export const useReadTest = ({ testId, enabled }: ReadTestParams) => {
  return useApiQuery({
    ...readTestOptions({
      client,
      path: { id: testId ?? '' },
    }),
    enabled: enabled !== false && testId !== null,
  });
};

export type ReadTestParams = {
  testId: string | null;
  enabled?: boolean;
};
