import type { FindLaunchesResponse } from '@total-report/core-contract/client';
import { findLaunchesOptions } from '@total-report/core-contract/client/react-query';
import { client } from '@/lib/api-client.js';
import { useApiQuery } from '@/lib/use-api-query.js';

export const useFindLaunches = ({
  pagination,
  filters,
  enabled,
}: FindLaunchesParams) => {
  return useApiQuery({
    ...findLaunchesOptions({
      client,
      query: {
        offset: pagination.offset,
        limit: pagination.limit,
        'name~cnt': filters.titleContains,
        attr: filters.attr,
        savedFilterId: filters.savedFilterId,
      },
    }),
    enabled: enabled !== false,
  });
};

export type FindLaunchesParams = {
  filters: {
    titleContains?: string;
    attr?: string[];
    savedFilterId?: string;
  };
  pagination: {
    offset: number;
    limit: number;
  };
  enabled?: boolean;
};

export type LaunchEntity = FindLaunchesResponse['items'][0];
