import type { FindTestStatusesResponse } from '@total-report/core-contract/client';
import { findTestStatusesOptions } from '@total-report/core-contract/client/react-query';
import { client } from '@/lib/api-client.js';
import { useApiQuery } from '@/lib/use-api-query.js';

export const useFindStatuses = (
  params?: FindStatusesParams,
): FindStatusesResult => {
  const query = useApiQuery({
    ...findTestStatusesOptions({ client }),
    enabled: params?.enabled !== false,
  });

  if (query.isPending) {
    return {
      isPending: true,
      isError: false,
      data: null,
      refetch: () => query.refetch(),
    };
  }

  if (query.isError || query.data?.status !== 200) {
    return {
      isPending: false,
      isError: true,
      data: null,
      refetch: () => query.refetch(),
    };
  }

  return {
    isPending: false,
    isError: false,
    data: query.data.body,
    refetch: () => query.refetch(),
  };
};

export type FindStatusesParams = {
  enabled?: boolean;
};

export type FindStatusesResult =
  | {
      isPending: true;
      isError: false;
      data: null;
      refetch: () => void;
    }
  | {
      isPending: false;
      isError: true;
      data: null;
      refetch: () => void;
    }
  | {
      isPending: false;
      isError: false;
      data: FindTestStatusesResponse;
      refetch: () => void;
    };

export type StatusEntity = FindTestStatusesResponse['items'][0];
