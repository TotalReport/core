import { AttributeBadges } from "@/components/ui/attribute-badges.js";
import { Button } from "@/components/ui/button.jsx";
import ErrorRetry from "@/components/ui/error-retry.js";
import { PaginationBlock } from "@/components/ui/pagination-block.jsx";
import { ScrollArea } from "@/components/ui/scroll-area.js";
import StatusSummary from "@/containers/launches-list/status-summary.jsx";
import { TestsFilterLinkButton } from "@/containers/test-statistics/tests-filter-link-button.jsx";
import {
  LaunchEntity,
  useFindLaunches,
} from "@/hooks/api/launches/use-find-launches.js";
import { useFindTestEntitiesStatusesCounts } from "@/hooks/api/test-entities/use-find-test-entities-statuses-counts.js";
import { buildTestsFilterPath } from "@/lib/test-statistics-utils.js";
import { cn } from "@/lib/utils.js";
import { LaunchesUrlFilters } from "@/types/launches-url-params.js";
import { Link } from "@modern-js/runtime/router";
import { formatDistanceToNow } from "date-fns";
import { ListChecks } from "lucide-react";
import { Skeleton } from "../../components/ui/skeleton.jsx";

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
  filters: { "title~cnt": titleContains, attr },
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
    },
    enabled: true,
  });

  const launchesData = launchesQuery.data;
  const launchesLoading = launchesQuery.isPending;
  const launchesError = launchesQuery.isError;

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <ScrollArea className="min-h-0 flex-1 overflow-hidden">
        {launchesLoading && (
          <div className="flex flex-col gap-2 p-2">
            {[1, 2, 3].map((i) => (
              <div
                key={i}
                className="flex flex-col gap-1 rounded-lg border p-3"
              >
                <div className="flex items-center">
                  <Skeleton className="h-4 w-32" />
                  <div className="ml-auto">
                    <Skeleton className="h-3 w-20" />
                  </div>
                </div>
                <div className="mt-2">
                  <Skeleton className="h-3 w-40" />
                </div>
                <div className="mt-2">
                  <Skeleton className="h-3 w-24" />
                </div>
              </div>
            ))}
          </div>
        )}
        {!launchesLoading && launchesError && (
          <div className="p-4 h-full flex items-center justify-center">
            <div className="text-center">
              <ErrorRetry onRetry={() => launchesQuery.refetch()} />
            </div>
          </div>
        )}

        {!launchesLoading &&
          !launchesError &&
          launchesData?.body.items?.length === 0 && (
            <div className="flex items-center justify-center h-40">
              <div className="text-center">
                <p className="text-lg font-bold text-secondary-foreground">
                  No launches found
                </p>
                <p className="text-sm text-muted-foreground mt-1">
                  Try adjusting filters
                </p>
              </div>
            </div>
          )}

        {!launchesLoading &&
          !launchesError &&
          launchesData?.body.items != undefined &&
          launchesData?.body.items?.length > 0 && (
            <div className="flex flex-col gap-2 p-2">
              {launchesData.body.items.map((launch) => (
                <LaunchesListItem
                  key={launch.id}
                  launch={launch}
                  selected={launch.id === selectedId}
                  onClick={() => onSelect(launch.id)}
                  onAttributeClick={onAttributeClick}
                />
              ))}
            </div>
          )}
      </ScrollArea>

      {launchesData && (
        <div className="border-t">
          <PaginationBlock
            page={page}
            pageSize={pageSize}
            totalItems={launchesData.body.pagination.total}
            setPage={setPage}
            setPageSize={setPageSize}
          />
        </div>
      )}
    </div>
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
    <button
      key={launch.id}
      className={cn(
        "flex w-full flex-col gap-1.5 rounded-md border border-transparent px-3 py-2.5 text-left text-sm transition-colors hover:bg-accent/60",
        selected && "border-border bg-muted/70",
      )}
      onClick={onClick}
    >
      <div className="flex items-start gap-3">
        <div className="min-w-0 flex-1 font-medium leading-snug">
          {launch.title}
        </div>
        <div
          className={cn(
            "shrink-0 text-xs tabular-nums",
            selected ? "text-foreground" : "text-muted-foreground",
          )}
        >
          {formatDistanceToNow(new Date(launch.startedTimestamp), {
            addSuffix: true,
          })}
        </div>
      </div>
      <LaunchStatusesSummary launchId={launch.id} />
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
              onClick={(e) => e.stopPropagation()}
            >
              <ListChecks />
              View tests
            </Link>
          </Button>
        )}
      </div>
    </button>
  );
}

function LaunchStatusesSummary({ launchId }: { launchId: string }) {
  const countsQuery = useFindTestEntitiesStatusesCounts({
    filters: { launchId, distinct: true },
  });

  const countsLoading = countsQuery.isPending;
  const countsError = countsQuery.isError;
  const countsData = countsQuery.data?.body ?? [];

  const aggregated = countsData.reduce((acc: Map<string | null, number>, curr) => {
    const id = curr.statusId ?? null;
    acc.set(id, (acc.get(id) || 0) + curr.count);
    return acc;
  }, new Map<string | null, number>());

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
        statusesToShow.map((s) => {
          const href = buildTestsFilterPath({
            launchId,
            statusIds: [s.statusId],
          });

          return (
            <div
              key={String(s.statusId)}
              className="flex items-center gap-1 text-xs text-muted-foreground"
            >
              <StatusSummary statusId={s.statusId} size="w-2.5 h-2.5" />
              <span className="font-medium tabular-nums text-foreground/80">
                {s.count}
              </span>
              {href != null && (
                <TestsFilterLinkButton
                  href={href}
                  label="View tests with this status"
                />
              )}
            </div>
          );
        })
      )}
    </div>
  );
}
