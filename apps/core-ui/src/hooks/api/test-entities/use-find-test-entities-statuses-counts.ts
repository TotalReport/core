import type { FindTestEntitiesCountsByStatusesResponse } from '@total-report/core-contract/client';
import { findTestEntitiesCountsByStatusesOptions } from '@total-report/core-contract/client/react-query';
import { client } from '@/lib/api-client.js';
import { useApiQuery } from '@/lib/use-api-query.js';

export const useFindTestEntitiesStatusesCounts = ({
  filters,
  enabled = true,
}: FindTestEntitiesStatusesCountsParams) => {
  const { launchId, distinct } = filters;
  return useApiQuery({
    ...findTestEntitiesCountsByStatusesOptions({
      client,
      query: {
        launchId,
        distinct,
      },
    }),
    enabled: enabled !== false,
  });
};

export type FindTestEntitiesStatusesCountsParams = {
  filters: {
    launchId?: string;
    distinct: boolean;
  };
  enabled?: boolean;
};

export type TestEntityType =
  FindTestEntitiesCountsByStatusesResponse[0]['entityType'];
