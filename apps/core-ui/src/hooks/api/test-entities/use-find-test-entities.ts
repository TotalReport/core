import type { contract } from '@total-report/core-contract/contract';
import type { TestUniqueness } from '@total-report/core-contract/tests';
import type { ClientInferResponseBody } from '@ts-rest/core';
import { api } from '@/lib/api-client.js';
import { testEntityFilterQueryParts } from './test-entity-filter-query.js';

export const useFindTestEntities = ({
  pagination,
  filters,
  enabled,
}: FindTestEntitiesParams) => {
  const uniqueness = filters.uniqueness ?? 'none';
  const filterParts = testEntityFilterQueryParts(filters);

  return api.findTests.useQuery({
    queryKey: [
      'test-entities',
      pagination.offset,
      pagination.limit,
      uniqueness,
      ...filterParts.queryKey,
      filters.argumentsHash,
      filters.externalArgumentsHash,
    ],
    queryData: {
      query: {
        offset: pagination.offset,
        limit: pagination.limit,
        uniqueness,
        ...filterParts.query,
        argumentsHash: filters.argumentsHash,
        externalArgumentsHash: filters.externalArgumentsHash,
      },
    },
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

export type TestEntity = FindTestEntitiesResponseData['items'][0];

export type FindTestEntitiesResponseData = ClientInferResponseBody<
  typeof contract.findTests,
  200
>;
