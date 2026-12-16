import { findTestArtifactsOptions } from '@total-report/core-contract/client/react-query';
import { client } from '@/lib/api-client.js';
import { useApiQuery } from '@/lib/use-api-query.js';

export const useFindTestArtifacts = (params: FindTestArtifactsParams) => {
  return useApiQuery({
    ...findTestArtifactsOptions({
      client,
      query: {
        testId: params.filters.testId,
        limit: params.filters.limit ?? 50,
        offset: params.filters.offset ?? 0,
      },
    }),
    enabled: params?.enabled !== false,
  });
};

export type FindTestArtifactsParams = {
  filters: {
    testId: string;
    limit?: number;
    offset?: number;
  };
  enabled?: boolean;
};
