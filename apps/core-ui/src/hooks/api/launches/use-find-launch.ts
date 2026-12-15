import { readLaunchOptions } from '@total-report/core-contract/client/react-query';
import { client } from '@/lib/api-client.js';
import { useApiQuery } from '@/lib/use-api-query.js';

export const useFindLaunch = ({
  filters: { id },
  enabled,
}: FindLaunchParams) => {
  return useApiQuery({
    ...readLaunchOptions({
      client,
      path: { id },
    }),
    enabled: enabled !== false,
  });
};

export type FindLaunchParams = {
  filters: {
    id: string;
  };
  enabled?: boolean;
};
