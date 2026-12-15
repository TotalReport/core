import type { FindTestStatusGroupsResponse } from '@total-report/core-contract/client';
import { findTestStatusGroupsOptions } from '@total-report/core-contract/client/react-query';
import { client } from '@/lib/api-client.js';
import { useApiQuery } from '@/lib/use-api-query.js';

export const useFindStatusGroups = (
  params?: FindStatusGroupsParams,
): FindStatusGroupsResult => {
  const query = useApiQuery({
    ...findTestStatusGroupsOptions({ client }),
    enabled: params?.enabled !== false,
  });

  if (query.isPending) {
    return {
      isPending: true,
      isError: false,
      data: null,
    };
  }

  if (query.isError || query.data?.status !== 200) {
    return {
      isPending: false,
      isError: true,
      data: null,
    };
  }

  return {
    isPending: false,
    isError: false,
    data: query.data.body,
  };
};

export type FindStatusGroupsParams = {
  enabled?: boolean;
};

export type FindStatusGroupsResult =
  | {
      isPending: true;
      isError: false;
      data: null;
    }
  | {
      isPending: false;
      isError: true;
      data: null;
    }
  | {
      isPending: false;
      isError: false;
      data: FindTestStatusGroupsResponse;
    };

export type StatusGroupEntity = FindTestStatusGroupsResponse['items'][0];
