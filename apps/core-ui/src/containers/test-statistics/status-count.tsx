import type { TestEntityType } from '@total-report/core-contract/client';
import ErrorRetry from '@/components/ui/error-retry.js';
import { useFindStatus } from '@/hooks/api/statuses/use-find-status.jsx';
import { buildTestsFilterPath } from '@/lib/test-statistics-utils.js';
import { Skeleton } from '../../components/ui/skeleton.jsx';
import { StatusDot } from './status-dot.jsx';
import { TestsFilterLinkButton } from './tests-filter-link-button.jsx';

export type StatusCountProps = {
  /**
   * The ID of the status to display details for. If null, it indicates a status that is not set yet (test entity in progress).
   */
  statusId: string | null;
  /**
   * The count of test entities associated with this status.
   */
  count: number;
  launchId?: string;
  attr?: string[];
  uniqueness?: 'testCaseId' | 'params' | 'overall';
  entityType?: TestEntityType;
};

export const StatusCount = ({
  statusId,
  count,
  launchId,
  attr,
  uniqueness,
  entityType,
}: StatusCountProps) => {
  const statusQuery = useFindStatus({
    enabled: statusId != null,
    filters: {
      id: statusId ?? '',
    },
  });

  const response = statusQuery.data?.body;

  const href =
    entityType !== undefined
      ? buildTestsFilterPath({
          launchId,
          entityType,
          statusIds: [statusId],
          attr,
          uniqueness,
        })
      : null;

  if (statusQuery.isError) {
    const handleRetry = () => {
      statusQuery.refetch();
    };

    return (
      <div className="flex items-center justify-between w-full">
        <ErrorRetry onRetry={handleRetry} />
        <span className="text-sm font-medium ml-4">{count}</span>
      </div>
    );
  }

  if (statusId != null && statusQuery.isPending) {
    return (
      <div className="flex items-center justify-between w-full">
        <div className="flex items-center gap-2 min-w-0">
          <Skeleton className="h-3 w-3 rounded-full" />
          <Skeleton className="h-4 w-20" />
        </div>
        <Skeleton className="h-4 w-8" />
      </div>
    );
  }

  return (
    <div className="flex items-center justify-between w-full gap-2">
      <div className="flex items-center gap-2 min-w-0">
        <StatusDot
          color={response?.color}
          size="w-2 h-2"
          title={response?.title}
        />
        <span className="text-sm truncate">{response?.title || 'Not set'}</span>
        {href != null && (
          <TestsFilterLinkButton
            href={href}
            label={
              response?.title
                ? `View ${response.title} results`
                : 'View filtered tests'
            }
          />
        )}
      </div>
      <span className="text-sm font-medium shrink-0">{count}</span>
    </div>
  );
};
