import type { contract } from '@total-report/core-contract/contract';
import type { BusinessTreeUniqueness } from '@total-report/core-contract/tests';
import type { ClientInferResponseBody } from '@ts-rest/core';
import { testEntityFilterQueryParts } from '@/hooks/api/test-entities/test-entity-filter-query.js';
import { api } from '@/lib/api-client.js';

export type { BusinessTreeUniqueness };

export const useFindBusinessTree = ({
  filters,
  businessPathPrefix,
  enabled,
}: FindBusinessTreeParams) => {
  const uniqueness = filters.uniqueness ?? 'params';
  const filterParts = testEntityFilterQueryParts(filters);

  return api.findBusinessTree.useQuery({
    queryKey: [
      'business-tree',
      businessPathPrefix ?? '',
      uniqueness,
      ...filterParts.queryKey,
    ],
    queryData: {
      query: {
        businessPathPrefix: businessPathPrefix || undefined,
        uniqueness,
        ...filterParts.query,
      },
    },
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

export type BusinessTreeResponse = ClientInferResponseBody<
  typeof contract.findBusinessTree,
  200
>;

export type BusinessTreeNode = BusinessTreeResponse['nodes'][number];
