import { useFindStatusGroup } from "@/hooks/api/status-groups/use-find-status-group.jsx";
import { buildTestsFilterPath } from "@/lib/test-statistics-utils.js";
import { ChevronDown, ChevronRight } from "lucide-react";
import { useState } from "react";
import { StatusCount } from "./status-count.jsx";
import { StatusDot } from "./status-dot.jsx";
import { TestsFilterLinkButton } from "./tests-filter-link-button.jsx";
import { Skeleton } from "../../components/ui/skeleton.jsx";
import ErrorRetry from "@/components/ui/error-retry.js";

export type StatusGroupDetailProps = {
  /**
   * The ID of the status group where the statuses belong.
   */
  groupId: string | null;
  /**
   * Map of status IDs to their counts within this group.
   */
  counts: Map<string | null, number>;
  launchId?: string;
  entityType?: "beforeTest" | "test" | "afterTest";
};

export const StatusGroupDetail = ({
  groupId,
  counts,
  launchId,
  entityType,
}: StatusGroupDetailProps) => {
  // Only enable the query when we have a concrete group id (null means "not set")
  const statusGroupQuery = useFindStatusGroup({
    enabled: groupId != null,
    filters: {
      id: groupId == null ? "" : groupId,
    },
  });

  const [isExpanded, setIsExpanded] = useState(false);

  const statusGroupResponse = statusGroupQuery.data?.body;

  const totalCount =
    counts.size === 0
      ? 0
      : Array.from(counts.values()).reduce((a, b) => a + b, 0);

  const href =
    entityType !== undefined
      ? buildTestsFilterPath({
          launchId,
          entityType,
          statusIds: Array.from(counts.keys()),
        })
      : null;

  const title =
    statusGroupResponse?.title ?? (groupId == null ? "Not set" : undefined);

  return (
    <div>
      <div
        className="flex items-center justify-between cursor-pointer"
        onClick={() => setIsExpanded(!isExpanded)}
      >
        <div className="flex items-center min-w-0">
          <ExpandableChevron isExpanded={isExpanded} />
          {groupId != null && statusGroupQuery.isPending ? (
            <Skeleton className="h-3 w-3 rounded-full mr-2" />
          ) : (
            <StatusDot color={statusGroupResponse?.color} size="w-3 h-3 mr-2" />
          )}
          {groupId != null && statusGroupQuery.isPending ? (
            <Skeleton className="h-4 w-28 mr-2" />
          ) : statusGroupQuery.isError ? (
            <ErrorRetry onRetry={() => statusGroupQuery.refetch()} label={"Err."} />
          ) : (
            <span className="truncate">{title ?? "Not set"}</span>
          )}
          <span className="ml-2 text-sm text-muted-foreground">
            ({totalCount})
          </span>
          {href != null && (
            <span className="ml-1">
              <TestsFilterLinkButton
                href={href}
                label={title ? `View ${title} results` : "View filtered tests"}
              />
            </span>
          )}
        </div>
      </div>

      {isExpanded && (
        <div className="pl-6 mt-2 space-y-2">
          {Array.from(counts.entries()).map(([statusId, count], idx) => (
            <StatusCount
              key={idx}
              statusId={statusId}
              count={count}
              launchId={launchId}
              entityType={entityType}
            />
          ))}
        </div>
      )}
    </div>
  );
};

const ExpandableChevron = ({ isExpanded }: { isExpanded: boolean }) => {
  return isExpanded ? (
    <ChevronDown className="h-4 w-4 mr-1" />
  ) : (
    <ChevronRight className="h-4 w-4 mr-1" />
  );
};
