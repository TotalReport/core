import type { FindBusinessTreeResponse } from '@total-report/core-contract/client';
import { findBusinessTreeOptions } from '@total-report/core-contract/client/react-query';
import type { BusinessTreeUniqueness } from '@total-report/core-contract/tests';
import { testEntityFilterQueryParts } from '@/hooks/api/test-entities/test-entity-filter-query.js';
import { client } from '@/lib/api-client.js';
import { useApiQuery } from '@/lib/use-api-query.js';

export type { BusinessTreeUniqueness };

export const useFindBusinessTree = ({
  filters,
  businessPathPrefix,
  enabled,
}: FindBusinessTreeParams) => {
  const uniqueness = filters.uniqueness ?? 'params';
  const filterParts = testEntityFilterQueryParts(filters);

  return useApiQuery({
    ...findBusinessTreeOptions({
      client,
      query: {
        businessPathPrefix: businessPathPrefix || undefined,
        uniqueness,
        ...filterParts.query,
      },
    }),
    enabled: enabled !== false,
  });
};

export type FindBusinessTreeParams = {
  filters: {
    uniqueness?: BusinessTreeUniqueness;
    'title~cnt'?: string;
    attr?: string[];
    launchId?: string;
    correlationId?: string;
    entityTypes?: ('beforeTest' | 'test' | 'afterTest')[];
    statusIds?: string[];
  };
  businessPathPrefix?: string;
  enabled?: boolean;
};

export type BusinessTreeNode = FindBusinessTreeResponse['nodes'][number];
