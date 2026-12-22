import type { FindBehaviorsResponse } from '@total-report/core-contract/client';
import { findBehaviorsOptions } from '@total-report/core-contract/client/react-query';
import type { BehaviorsTreeUniqueness } from '@total-report/core-contract/tests';
import { testEntityFilterQueryParts } from '@/hooks/api/test-entities/test-entity-filter-query.js';
import { client } from '@/lib/api-client.js';
import { useApiQuery } from '@/lib/use-api-query.js';

export type { BehaviorsTreeUniqueness };

export const useFindBehaviors = ({
  filters,
  behaviorPrefix,
  enabled,
}: FindBehaviorsParams) => {
  const uniqueness = filters.uniqueness ?? 'params';
  const filterParts = testEntityFilterQueryParts(filters);

  return useApiQuery({
    ...findBehaviorsOptions({
      client,
      query: {
        behaviorPrefix: behaviorPrefix || undefined,
        uniqueness,
        ...filterParts.query,
      },
    }),
    enabled: enabled !== false,
  });
};

export type FindBehaviorsParams = {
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
  behaviorPrefix?: string;
  enabled?: boolean;
};

export type BehaviorsTreeNode = FindBehaviorsResponse['nodes'][number];
