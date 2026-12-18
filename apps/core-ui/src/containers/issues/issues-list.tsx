import { Link } from '@modern-js/runtime/router';
import type { Issue } from '@total-report/core-contract/client';
import { IssueOpenPill, IssueSeverityPill } from '@/containers/issues/issue-pills.js';
import { EntityListShell } from '@/containers/list/entity-list-shell.js';
import { useFindIssues } from '@/hooks/api/issues/use-find-issues.js';
import {
  ISSUE_SEVERITIES,
  issueSeverityLabel,
} from '@/lib/issues.js';

export type IssuesListFilters = {
  nameContains?: string;
  closed?: boolean;
  severity?: (typeof ISSUE_SEVERITIES)[number];
  launchId?: string;
};

export function IssuesList({
  filters,
  pagination,
  onFiltersChange,
}: {
  filters: IssuesListFilters;
  pagination: {
    page: number;
    pageSize: number;
    setPage: (page: number) => void;
    setPageSize: (pageSize: number) => void;
  };
  onFiltersChange: (filters: IssuesListFilters) => void;
}) {
  const query = useFindIssues({
    filters,
    pagination: {
      offset: (pagination.page - 1) * pagination.pageSize,
      limit: pagination.pageSize,
    },
  });
  const items: Issue[] = query.data?.body.items ?? [];
  const total = query.data?.body.pagination.total ?? 0;

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <div className="flex flex-wrap items-end gap-2 border-b p-3">
        <label className="flex flex-col gap-1 text-xs text-muted-foreground">
          Name
          <input
            className="h-9 rounded-md border bg-background px-2 text-sm text-foreground"
            value={filters.nameContains ?? ''}
            onChange={event =>
              onFiltersChange({
                ...filters,
                nameContains: event.target.value || undefined,
              })
            }
          />
        </label>
        <label className="flex flex-col gap-1 text-xs text-muted-foreground">
          Closed
          <select
            className="h-9 rounded-md border bg-background px-2 text-sm text-foreground"
            value={
              filters.closed === undefined
                ? ''
                : filters.closed
                  ? 'true'
                  : 'false'
            }
            onChange={event =>
              onFiltersChange({
                ...filters,
                closed:
                  event.target.value === ''
                    ? undefined
                    : event.target.value === 'true',
              })
            }
          >
            <option value="">Any</option>
            <option value="false">Open</option>
            <option value="true">Closed</option>
          </select>
        </label>
        <label className="flex flex-col gap-1 text-xs text-muted-foreground">
          Severity
          <select
            className="h-9 rounded-md border bg-background px-2 text-sm text-foreground"
            value={filters.severity ?? ''}
            onChange={event =>
              onFiltersChange({
                ...filters,
                severity:
                  event.target.value === ''
                    ? undefined
                    : (event.target.value as IssuesListFilters['severity']),
              })
            }
          >
            <option value="">Any</option>
            {ISSUE_SEVERITIES.map(severity => (
              <option key={severity} value={severity}>
                {issueSeverityLabel(severity)}
              </option>
            ))}
          </select>
        </label>
        {filters.launchId ? (
          <button
            type="button"
            className="h-9 rounded-md border px-2 text-sm"
            onClick={() => onFiltersChange({ ...filters, launchId: undefined })}
          >
            Launch filter
          </button>
        ) : null}
      </div>
      <EntityListShell
        isPending={query.isPending}
        isError={query.isError}
        onRetry={() => {
          query.refetch();
        }}
        isEmpty={items.length === 0}
        emptyTitle="No issues"
        pagination={{
          page: pagination.page,
          pageSize: pagination.pageSize,
          totalItems: total,
          setPage: pagination.setPage,
          setPageSize: pagination.setPageSize,
        }}
      >
        {items.map((issue: Issue) => (
          <Link
            key={issue.id}
            to={`/issues/${encodeURIComponent(issue.id)}`}
            className="rounded-lg border p-3"
          >
            <div className="flex items-center justify-between gap-2">
              <span className="font-medium">{issue.id}</span>
              <span className="flex items-center gap-1">
                <IssueSeverityPill severity={issue.severity} />
                <IssueOpenPill closedTimestamp={issue.closedTimestamp} />
              </span>
            </div>
            <div className="mt-1 text-sm">{issue.name}</div>
          </Link>
        ))}
      </EntityListShell>
    </div>
  );
}
