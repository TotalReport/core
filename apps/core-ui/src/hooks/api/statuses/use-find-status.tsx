import { readTestStatusOptions } from '@total-report/core-contract/client/react-query';
import { client } from '@/lib/api-client.js';
import { useApiQuery } from '@/lib/use-api-query.js';

export const useFindStatus = (params: FindStatusParams) => {
  return useApiQuery({
    ...readTestStatusOptions({
      client,
      path: { id: params.filters.id },
    }),
    enabled: params?.enabled !== false,
  });
};

export type FindStatusParams = {
  filters: {
    id: string;
  };
  enabled?: boolean;
};
