import type { DashboardDetail } from '@total-report/core-contract/client';
import { readDashboardOptions } from '@total-report/core-contract/client/react-query';
import { client } from '@/lib/api-client.js';
import { useApiQuery } from '@/lib/use-api-query.js';

export const useReadDashboard = ({
  id,
  enabled,
  pollWhileCalculating = false,
}: {
  id: string;
  enabled?: boolean;
  pollWhileCalculating?: boolean;
}) => {
  return useApiQuery({
    ...readDashboardOptions({
      client,
      path: { id },
    }),
    enabled: enabled !== false && id.length > 0,
    refetchInterval: query => {
      if (!pollWhileCalculating) {
        return false;
      }
      const data = query.state.data as DashboardDetail | undefined;
      return data?.widgets.some(widget => widget.isCalculating) ? 1000 : false;
    },
  });
};

export type { DashboardDetail };
