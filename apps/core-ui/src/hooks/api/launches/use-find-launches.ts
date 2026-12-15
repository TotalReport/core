import type { contract } from '@total-report/core-contract/contract';
import type { ClientInferResponseBody } from '@ts-rest/core';
import { api } from '@/lib/api-client.js';

export const useFindLaunches = ({
  pagination,
  filters,
  enabled,
}: FindLaunchesParams) => {
  return api.findLaunches.useQuery({
    queryKey: [
      'launches',
      pagination.offset,
      pagination.limit,
      filters.titleContains,
      filters.attr,
    ],
    queryData: {
      query: {
        offset: pagination.offset,
        limit: pagination.limit,
        'title~cnt': filters.titleContains,
        attr: filters.attr,
      },
    },
    enabled: enabled !== false,
  });
};

export type FindLaunchesParams = {
  filters: {
    titleContains?: string;
    attr?: string[];
  };
  pagination: {
    offset: number;
    limit: number;
  };
  enabled?: boolean;
};

export type LaunchEntity = FindLaunchesResponseData['items'][0];

export type FindLaunchesResponseData = ClientInferResponseBody<
  typeof contract.findLaunches,
  200
>;
