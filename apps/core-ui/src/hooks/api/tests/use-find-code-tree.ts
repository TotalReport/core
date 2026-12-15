import type { FindCodeTreeResponse } from '@total-report/core-contract/client';
import { findCodeTreeOptions } from '@total-report/core-contract/client/react-query';
import type { BusinessTreeUniqueness } from '@total-report/core-contract/tests';
import { testEntityFilterQueryParts } from '@/hooks/api/test-entities/test-entity-filter-query.js';
import { client } from '@/lib/api-client.js';
import { useApiQuery } from '@/lib/use-api-query.js';

export const useFindCodeTree = ({
  filters,
  codeLanguage,
  codePathPrefix,
  enabled,
}: FindCodeTreeParams) => {
  const uniqueness = filters.uniqueness ?? 'params';
  const filterParts = testEntityFilterQueryParts(filters);

  return useApiQuery({
    ...findCodeTreeOptions({
      client,
      query: {
        codeLanguage: codeLanguage || undefined,
        codePathPrefix: codePathPrefix || undefined,
        uniqueness,
        ...filterParts.query,
      },
    }),
    enabled: enabled !== false,
  });
};

export type FindCodeTreeParams = {
  filters: {
    uniqueness?: BusinessTreeUniqueness;
    'title~cnt'?: string;
    attr?: string[];
    launchId?: string;
    correlationId?: string;
    entityTypes?: ('beforeTest' | 'test' | 'afterTest')[];
    statusIds?: string[];
  };
  codeLanguage?: string;
  codePathPrefix?: string;
  enabled?: boolean;
};

export type CodeTreeNode = FindCodeTreeResponse['nodes'][number];
