import type { TestEntityType } from '@total-report/core-contract/client';
import ErrorRetry from '@/components/ui/error-retry.js';
import { useFindStatusGroup } from '@/hooks/api/status-groups/use-find-status-group.jsx';
import { buildTestsFilterPath } from '@/lib/test-statistics-utils.js';
import { Skeleton } from '../../components/ui/skeleton.jsx';
import { StatusDot } from './status-dot.jsx';
import { TestsFilterLinkButton } from './tests-filter-link-button.jsx';

export type StatusGroupSummaryProps = {
  groupId: string | null;
  count: number;
  launchId?: string;
  attr?: string[];
  uniqueness?: 'testCaseId' | 'params' | 'overall';
  entityType?: TestEntityType;
  statusIds?: (string | null)[];
};

export const StatusGroupCountSummary = ({
  groupId,
  count,
  launchId,
  attr,
  uniqueness,
  entityType,
  statusIds,
}: StatusGroupSummaryProps) => {
  const statusGroupQuery = useFindStatusGroup({
    enabled: groupId !== undefined,
    filters: {
      id: groupId ?? '',
    },
  });

  const hasUndefinedColor = groupId == null;
  const href =
    entityType !== undefined
      ? buildTestsFilterPath({
          launchId,
          entityType,
          statusIds: statusIds ?? [],
          attr,
          uniqueness,
        })
      : null;

  const groupTitle = statusGroupQuery.data?.body?.title;

  return (
    <div className="flex items-center gap-0.5">
      {statusGroupQuery.isError ? (
        <ErrorRetry
          onRetry={() => statusGroupQuery.refetch()}
          label={'Err.'}
          className="mr-1"
        />
      ) : groupId != null && statusGroupQuery.isPending ? (
        <Skeleton className="h-3 w-3 rounded-full mr-1" />
      ) : (
        <StatusDot
          color={hasUndefinedColor ? null : statusGroupQuery.data?.body?.color}
          title={groupTitle}
        />
      )}
      <span className="text-sm font-medium">{count}</span>
      {href != null && (
        <TestsFilterLinkButton
          href={href}
          label={
            groupTitle
              ? `View ${groupTitle} ${entityType} results`
              : 'View filtered tests'
          }
        />
      )}
    </div>
  );
};
