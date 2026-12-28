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
  useSavedUniqueness,
}: FindTestEntitiesParams) => {
  const uniqueness =
    filters.savedFilterId && useSavedUniqueness
      ? undefined
      : (filters.uniqueness ?? 'none');
  const filterParts = testEntityFilterQueryParts(filters);

  return useApiQuery({
    ...findTestsOptions({
      client,
      query: {
        offset: pagination.offset,
        limit: pagination.limit,
        uniqueness,
        ...filterParts.query,
        issueId: filters.issueId,
        savedFilterId: filters.savedFilterId,
        parametersHash: filters.parametersHash,
        externalParametersHash: filters.externalParametersHash,
      },
    }),
    enabled: enabled !== false,
  });
};

export type FindTestEntitiesParams = {
  filters: {
    uniqueness?: TestUniqueness;
    'name~cnt'?: string;
    attr?: string[];
    launchAttr?: string[];
    launchId?: string;
    issueId?: string;
    savedFilterId?: string;
    testCaseId?: string;
    parametersHash?: string;
    externalParametersHash?: string;
    entityTypes?: ('beforeTest' | 'test' | 'afterTest')[];
    statusIds?: string[];
  };
  pagination: {
    offset: number;
    limit: number;
  };
  enabled?: boolean;
  /** Let the saved filter determine uniqueness on the server. */
  useSavedUniqueness?: boolean;
};

export type TestEntity = FindTestsResponse['items'][0];
