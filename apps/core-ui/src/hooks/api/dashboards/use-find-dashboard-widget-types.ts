import type { DashboardWidgetType } from '@total-report/core-contract/client';
import { findDashboardWidgetTypesOptions } from '@total-report/core-contract/client/react-query';
import { client } from '@/lib/api-client.js';
import { useApiQuery } from '@/lib/use-api-query.js';

export const useFindDashboardWidgetTypes = (enabled = true) => {
  return useApiQuery({
    ...findDashboardWidgetTypesOptions({ client }),
    enabled,
  });
};

export type { DashboardWidgetType };
