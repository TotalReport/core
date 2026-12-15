import type { FindLaunchesCountResponse } from '@total-report/core-contract/client';
import { findLaunchesCountOptions } from '@total-report/core-contract/client/react-query';
import { client } from '@/lib/api-client.js';
import { useApiQuery } from '@/lib/use-api-query.js';

export const useFindLaunchesCount = ({
  enabled = true,
}: FindLaunchesCountParams): FindLaunchesCountResult => {
  const query = useApiQuery({
    ...findLaunchesCountOptions({ client }),
    enabled: enabled !== false,
  });
  return {
    isPending: query.isPending,
    isError: query.isError,
    data: query.data?.status === 200 ? query.data.body : null,
  };
};

export type FindLaunchesCountParams = {
  enabled?: boolean;
};

export type FindLaunchesCountResult = {
  isPending: boolean;
  isError: boolean;
  data: FindLaunchesCountResponse | null;
};
