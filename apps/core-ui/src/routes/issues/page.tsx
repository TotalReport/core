import { IssuesList } from '@/containers/issues/issues-list.jsx';
import { useUrlParams } from '@/hooks/url/use-url-params.jsx';
import { ISSUE_SEVERITIES, type IssueSeverity } from '@/lib/issues.js';

export const title = 'Issues - Total Report';

const isSeverity = (value: string | undefined): value is IssueSeverity =>
  ISSUE_SEVERITIES.some(severity => severity === value);

export default function IssuesPage() {
  const { useParams } = useUrlParams();
  const { urlParams, setUrlParams } = useParams<{
    page: number;
    pageSize: number;
    'name~cnt': string | undefined;
    closed: string | undefined;
    severity: string | undefined;
    launchId: string | undefined;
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
  });

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <IssuesList
        pagination={{
          page: urlParams.page,
          pageSize: urlParams.pageSize,
          setPage: page => setUrlParams({ page }),
          setPageSize: pageSize => setUrlParams({ pageSize, page: 1 }),
        }}
        filters={{
          nameContains: urlParams['name~cnt'],
          closed:
            urlParams.closed === 'true'
              ? true
              : urlParams.closed === 'false'
                ? false
                : undefined,
          severity: isSeverity(urlParams.severity) ? urlParams.severity : undefined,
          launchId: urlParams.launchId,
        }}
        onFiltersChange={filters =>
          setUrlParams({
            page: 1,
            'name~cnt': filters.nameContains,
            closed:
              filters.closed === undefined
                ? undefined
                : filters.closed
                  ? 'true'
                  : 'false',
            severity: filters.severity,
            launchId: filters.launchId,
          })
        }
      />
    </div>
  );
}
