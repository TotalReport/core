import { readTestStatusGroupOptions } from '@total-report/core-contract/client/react-query';
import { client } from '@/lib/api-client.js';
import { useApiQuery } from '@/lib/use-api-query.js';

export const useFindStatusGroup = (params: FindStatusGroupParams) => {
  return useApiQuery({
    ...readTestStatusGroupOptions({
      client,
      path: { id: params.filters.id },
    }),
    enabled: params?.enabled !== false,
  });
};

export type FindStatusGroupParams = {
  filters: {
    id: string;
  };
  enabled?: boolean;
};
