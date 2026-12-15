import type { FindTestsResponse } from '@total-report/core-contract/client';
import { findTestsOptions } from '@total-report/core-contract/client/react-query';
import type { TestUniqueness } from '@total-report/core-contract/tests';
import { client } from '@/lib/api-client.js';
import { useApiQuery } from '@/lib/use-api-query.js';
import { testEntityFilterQueryParts } from './test-entity-filter-query.js';

export const useFindTestEntities = ({
  pagination,
  filters,
  enabled,
}: FindTestEntitiesParams) => {
  const uniqueness = filters.uniqueness ?? 'none';
  const filterParts = testEntityFilterQueryParts(filters);

  return useApiQuery({
    ...findTestsOptions({
      client,
      query: {
        offset: pagination.offset,
        limit: pagination.limit,
        uniqueness,
        ...filterParts.query,
        argumentsHash: filters.argumentsHash,
        externalArgumentsHash: filters.externalArgumentsHash,
      },
    }),
    enabled: enabled !== false,
  });
};

export type FindTestEntitiesParams = {
  filters: {
    uniqueness?: TestUniqueness;
    'title~cnt'?: string;
    attr?: string[];
    launchId?: string;
    correlationId?: string;
    argumentsHash?: string;
    externalArgumentsHash?: string;
    entityTypes?: ('beforeTest' | 'test' | 'afterTest')[];
    statusIds?: string[];
  };
  pagination: {
    offset: number;
    limit: number;
  };
  enabled?: boolean;
};

export type TestEntity = FindTestsResponse['items'][0];
