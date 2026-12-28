import { Link } from '@modern-js/runtime/router';
import type { Issue } from '@total-report/core-contract/client';
import { EntityAuditInline } from '@/containers/detail/entity-audit.js';
import {
  IssueOpenPill,
  IssueSeverityPill,
} from '@/containers/issues/issue-pills.js';
import { EntityListShell } from '@/containers/list/entity-list-shell.js';
import { listFilterItems } from '@/containers/list-filters/filter-items.jsx';
import type { ListFilterItem } from '@/containers/list-filters/list-filter-types.js';
import { ListFiltersChrome } from '@/containers/list-filters/list-filters-chrome.jsx';
import { useFindIssues } from '@/hooks/api/issues/use-find-issues.js';
import {
  ISSUE_SEVERITIES,
  type IssueSeverity,
  issueSeverityLabel,
} from '@/lib/issues.js';

export type IssuesListFilters = {
  'name~cnt'?: string;
  closed?: 'true' | 'false';
  severity?: IssueSeverity;
  launchId?: string;
  savedFilterId?: string;
};

const items = listFilterItems<IssuesListFilters>({ group: 'Issue' });

const ISSUE_FILTERS: ListFilterItem<IssuesListFilters>[] = [
  items.search({ field: 'name~cnt', placeholder: 'Search by issue name…' }),
  items.launch({ field: 'launchId', label: 'Reproduced in launch' }),
  items.select({
    field: 'closed',
    label: 'State',
    options: [
      { id: 'false', label: 'Open' },
      { id: 'true', label: 'Closed' },
    ],
  }),
  items.select({
    field: 'severity',
    label: 'Severity',
    options: ISSUE_SEVERITIES.map(severity => ({
      id: severity,
      label: issueSeverityLabel(severity),
    })),
  }),
  items.savedFilter({ field: 'savedFilterId', type: 'issues' }),
];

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
    filters: {
      nameContains: filters['name~cnt'],
      closed:
        filters.closed === undefined ? undefined : filters.closed === 'true',
      severity: filters.severity,
      launchId: filters.launchId,
      savedFilterId: filters.savedFilterId || undefined,
    },
    pagination: {
      offset: (pagination.page - 1) * pagination.pageSize,
      limit: pagination.pageSize,
    },
  });
  const issues: Issue[] = query.data?.body.items ?? [];
  const total = query.data?.body.pagination.total ?? 0;

  return (
    <ListFiltersChrome
      title="Issues"
      filters={filters}
      filterItems={ISSUE_FILTERS}
      onFiltersChange={onFiltersChange}
    >
      <EntityListShell
        isPending={query.isPending}
        isError={query.isError}
        onRetry={() => {
          query.refetch();
        }}
        isEmpty={issues.length === 0}
        emptyTitle="No issues"
        pagination={{
          page: pagination.page,
          pageSize: pagination.pageSize,
          totalItems: total,
          setPage: pagination.setPage,
          setPageSize: pagination.setPageSize,
        }}
      >
        {issues.map((issue: Issue) => (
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
            <div className="mt-1">
              <EntityAuditInline entity={issue} />
            </div>
          </Link>
        ))}
      </EntityListShell>
    </ListFiltersChrome>
  );
}
