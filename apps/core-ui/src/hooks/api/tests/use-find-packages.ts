import type { FindPackagesResponse } from '@total-report/core-contract/client';
import { findPackagesOptions } from '@total-report/core-contract/client/react-query';
import type { BehaviorsTreeUniqueness } from '@total-report/core-contract/tests';
import { testEntityFilterQueryParts } from '@/hooks/api/test-entities/test-entity-filter-query.js';
import { client } from '@/lib/api-client.js';
import { useApiQuery } from '@/lib/use-api-query.js';

export const useFindPackages = ({
  filters,
  language,
  codeRefPrefix,
  enabled,
}: FindPackagesParams) => {
  const uniqueness = filters.uniqueness ?? 'params';
  const filterParts = testEntityFilterQueryParts(filters);

  return useApiQuery({
    ...findPackagesOptions({
      client,
      query: {
        language: language || undefined,
        codeRefPrefix: codeRefPrefix || undefined,
        uniqueness,
        ...filterParts.query,
      },
    }),
    enabled: enabled !== false,
  });
};

export type FindPackagesParams = {
  filters: {
    uniqueness?: BehaviorsTreeUniqueness;
    'name~cnt'?: string;
    attr?: string[];
    launchAttr?: string[];
    launchId?: string;
    testCaseId?: string;
    entityTypes?: ('beforeTest' | 'test' | 'afterTest')[];
    statusIds?: string[];
  };
  language?: string;
  codeRefPrefix?: string;
  enabled?: boolean;
};

export type PackagesTreeNode = FindPackagesResponse['nodes'][number];
