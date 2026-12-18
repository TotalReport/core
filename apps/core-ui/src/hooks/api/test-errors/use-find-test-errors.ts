import { findTestErrorsOptions } from '@total-report/core-contract/client/react-query';
import { client } from '@/lib/api-client.js';
import { useApiQuery } from '@/lib/use-api-query.js';

export const useFindTestErrors = ({
  testId,
  stepId,
  enabled,
}: FindTestErrorsParams) => {
  return useApiQuery({
    ...findTestErrorsOptions({
      client,
      query: {
        testId,
        stepId,
      },
    }),
    enabled: enabled !== false && (testId !== undefined || stepId !== undefined),
  });
};

export type FindTestErrorsParams = {
  testId?: string;
  stepId?: string;
  enabled?: boolean;
};
