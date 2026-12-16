import type { FindDashboardsResponse } from '@total-report/core-contract/client';
import { findDashboardsOptions } from '@total-report/core-contract/client/react-query';
import { client } from '@/lib/api-client.js';
import { useApiQuery } from '@/lib/use-api-query.js';

export const useFindDashboards = ({
  pagination,
  filters,
  enabled,
}: FindDashboardsParams) => {
  return useApiQuery({
    ...findDashboardsOptions({
      client,
      query: {
        offset: pagination.offset,
        limit: pagination.limit,
        'title~cnt': filters.titleContains,
      },
    }),
    enabled: enabled !== false,
  });
};

export type FindDashboardsParams = {
  filters: {
    titleContains?: string;
  };
  pagination: {
    offset: number;
    limit: number;
  };
  enabled?: boolean;
};

export type DashboardListItem = FindDashboardsResponse['items'][0];
