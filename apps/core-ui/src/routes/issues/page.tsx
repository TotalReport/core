import {
  IssuesList,
  type IssuesListFilters,
} from '@/containers/issues/issues-list.jsx';
import { SavedFilterAlert } from '@/containers/list-filters/saved-filter-control.jsx';
import { useUrlParams } from '@/hooks/url/use-url-params.jsx';
import { asIssueSeverity } from '@/lib/issues.js';

export const title = 'Issues - Total Report';

const asClosed = (value: string | undefined): IssuesListFilters['closed'] =>
  value === 'true' || value === 'false' ? value : undefined;

export default function IssuesPage() {
  const { useParams } = useUrlParams();
  const { urlParams, setUrlParams } = useParams<{
    page: number;
    pageSize: number;
    'name~cnt': string | undefined;
    closed: string | undefined;
    severity: string | undefined;
    launchId: string | undefined;
    savedFilterId: string | undefined;
  }>({
    page: {
      defaultValue: 1,
      constraintFn: value => Math.max(1, value),
    },
    pageSize: {
      defaultValue: 10,
      constraintFn: value => Math.max(1, value),
    },
    'name~cnt': { defaultValue: undefined },
    closed: { defaultValue: undefined },
    severity: { defaultValue: undefined },
    launchId: { defaultValue: undefined },
    savedFilterId: { defaultValue: undefined },
  });

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <SavedFilterAlert id={urlParams.savedFilterId} type="issues" />
      <IssuesList
        pagination={{
          page: urlParams.page,
          pageSize: urlParams.pageSize,
          setPage: page => setUrlParams({ page }),
          setPageSize: pageSize => setUrlParams({ pageSize, page: 1 }),
        }}
        filters={{
          'name~cnt': urlParams['name~cnt'],
          closed: asClosed(urlParams.closed),
          severity: asIssueSeverity(urlParams.severity) ?? undefined,
          launchId: urlParams.launchId,
          savedFilterId: urlParams.savedFilterId,
        }}
        onFiltersChange={filters => setUrlParams({ page: 1, ...filters })}
      />
    </div>
  );
}
