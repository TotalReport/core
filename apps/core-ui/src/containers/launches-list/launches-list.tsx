import { Link } from '@modern-js/runtime/router';
import { ListChecks, Rocket } from 'lucide-react';
import { AttributeBadges } from '@/components/ui/attribute-badges.js';
import { Button } from '@/components/ui/button.jsx';
import ErrorRetry from '@/components/ui/error-retry.js';
import { Skeleton } from '@/components/ui/skeleton.jsx';
import { EntityAuditInline } from '@/containers/detail/entity-audit.js';
import StatusSummary from '@/containers/launches-list/status-summary.jsx';
import { EntityListShell } from '@/containers/list/entity-list-shell.jsx';
import { SelectableListRow } from '@/containers/list/selectable-list-row.jsx';
import {
  type LaunchEntity,
  useFindLaunches,
} from '@/hooks/api/launches/use-find-launches.js';
import { useFindTestEntitiesStatusesCounts } from '@/hooks/api/test-entities/use-find-test-entities-statuses-counts.js';
import { buildTestsFilterPath } from '@/lib/test-statistics-utils.js';
import type { LaunchesUrlFilters } from '@/types/launches-url-params.js';

interface LaunchesListContainerProps {
  pagination: {
    page: number;
    pageSize: number;
    setPage: (p: number) => void;
    setPageSize: (s: number) => void;
  };
  selection: {
    selectedId?: string;
    onSelect: (launchId: string) => void;
  };
  filters: LaunchesUrlFilters;
  onAttributeClick?: (attribute: { key?: string; value: string }) => void;
}

export default function LaunchesListContainer({
  pagination: { page, pageSize, setPage, setPageSize },
  selection: { selectedId, onSelect },
  filters: { 'name~cnt': titleContains, attr, savedFilterId },
  onAttributeClick,
}: LaunchesListContainerProps) {
  const launchesQuery = useFindLaunches({
    pagination: {
      offset: (page - 1) * pageSize,
      limit: pageSize,
    },
    filters: {
      titleContains: titleContains,
      attr,
      savedFilterId: savedFilterId || undefined,
    },
    enabled: true,
  });

  const items = launchesQuery.data?.body.items ?? [];
  const paginationTotal = launchesQuery.data?.body.pagination.total;

  return (
    <EntityListShell
      isPending={launchesQuery.isPending}
      isError={launchesQuery.isError}
      onRetry={() => launchesQuery.refetch()}
      isEmpty={items.length === 0}
      emptyTitle="No launches found"
      pagination={
        paginationTotal !== undefined
          ? {
              page,
              pageSize,
              totalItems: paginationTotal,
              setPage,
              setPageSize,
            }
          : undefined
      }
    >
      {items.map(launch => (
        <LaunchesListItem
          key={launch.id}
          launch={launch}
          selected={launch.id === selectedId}
          onClick={() => onSelect(launch.id)}
          onAttributeClick={onAttributeClick}
        />
      ))}
    </EntityListShell>
  );
}

interface LaunchItemProps {
  launch: LaunchEntity;
  selected: boolean;
  onClick: () => void;
  onAttributeClick?: (attribute: { key?: string; value: string }) => void;
}

function LaunchesListItem({
  launch,
  selected,
  onClick,
  onAttributeClick,
}: LaunchItemProps) {
  const testsHref = buildTestsFilterPath({ launchId: launch.id });

  return (
    <SelectableListRow
      title={launch.name}
      leading={
        <Rocket
          className="size-3.5 shrink-0 text-muted-foreground"
          aria-hidden="true"
        />
      }
      timestamp={launch.startedTimestamp}
      selected={selected}
      meta={<EntityAuditInline entity={launch} />}
      onClick={onClick}
      body={<LaunchStatusesSummary launchId={launch.id} />}
      footer={
        <div className="flex items-center justify-between gap-2">
          <AttributeBadges
            attributes={launch.attributes}
            onAttributeClick={onAttributeClick}
          />
          {testsHref != null && (
            <Button
              asChild
              variant="ghost"
              size="xs"
              className="shrink-0 text-muted-foreground hover:text-foreground"
            >
              <Link
                to={testsHref}
                title={testsHref}
                onClick={e => e.stopPropagation()}
              >
                <ListChecks />
                View tests
              </Link>
            </Button>
          )}
        </div>
      }
    />
  );
}

function LaunchStatusesSummary({ launchId }: { launchId: string }) {
  const countsQuery = useFindTestEntitiesStatusesCounts({
    filters: { launchId, distinct: true },
  });

  const countsLoading = countsQuery.isPending;
  const countsError = countsQuery.isError;
  const countsData = countsQuery.data?.body ?? [];

  const aggregated = countsData.reduce(
    (acc: Map<string | null, number>, curr) => {
      const id = curr.statusId ?? null;
      acc.set(id, (acc.get(id) || 0) + curr.count);
      return acc;
    },
    new Map<string | null, number>(),
  );

  const statusesToShow = Array.from(aggregated.entries())
    .map(([statusId, count]) => ({ statusId, count }))
    .sort((a, b) => b.count - a.count);

  return (
    <div className="flex w-full flex-wrap items-center gap-x-3 gap-y-1">
      {countsLoading ? (
        <div className="flex items-center gap-2">
          <Skeleton className="size-3 rounded-full" />
          <Skeleton className="h-3 w-12" />
        </div>
      ) : countsError ? (
        <ErrorRetry onRetry={() => countsQuery.refetch()} />
      ) : (
        statusesToShow.map(s => {
          const href = buildTestsFilterPath({
            launchId,
            statusIds: [s.statusId],
          });

          const content = (
            <>
              <StatusSummary statusId={s.statusId} size="w-2.5 h-2.5" />
              <span className="translate-y-0.5 font-medium tabular-nums text-foreground/80">
                {s.count}
              </span>
            </>
          );

          if (href == null) {
            return (
              <div
                key={String(s.statusId)}
                className="flex items-center gap-1 text-xs text-muted-foreground"
              >
                {content}
              </div>
            );
          }

          return (
            <Link
              key={String(s.statusId)}
              to={href}
              title="View tests with this status"
              onClick={event => event.stopPropagation()}
              className="inline-flex items-center gap-1 text-xs text-muted-foreground underline-offset-2 hover:text-foreground hover:underline"
            >
              {content}
            </Link>
          );
        })
      )}
    </div>
  );
}
