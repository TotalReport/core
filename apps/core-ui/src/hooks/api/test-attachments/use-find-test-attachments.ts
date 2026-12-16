import { findTestAttachmentsOptions } from '@total-report/core-contract/client/react-query';
import { client } from '@/lib/api-client.js';
import { useApiQuery } from '@/lib/use-api-query.js';

export const useFindTestAttachments = (params: FindTestAttachmentsParams) =>
  useApiQuery({
    ...findTestAttachmentsOptions({
      client,
      query: {
        testId: params.filters.testId,
        limit: params.filters.limit ?? 50,
        offset: params.filters.offset ?? 0,
      },
    }),
    enabled: params?.enabled !== false,
  });

export type FindTestAttachmentsParams = {
  filters: {
    testId: string;
    limit?: number;
    offset?: number;
  };
  enabled?: boolean;
};
