import { findTestStepsOptions } from '@total-report/core-contract/client/react-query';
import { client } from '@/lib/api-client.js';
import { useApiQuery } from '@/lib/use-api-query.js';

export const useFindTestSteps = (params: FindTestStepsParams) => {
  return useApiQuery({
    ...findTestStepsOptions({
      client,
      query: {
        testId: params.filters.testId,
      },
    }),
    enabled: params?.enabled !== false,
  });
};

export type FindTestStepsParams = {
  filters: {
    testId: string;
  };
  enabled?: boolean;
};
