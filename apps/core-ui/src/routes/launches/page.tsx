import { useNavigate } from '@modern-js/runtime/router';
import { LaunchesListBlock } from '@/containers/launches-list/launches-list-block.jsx';
import { SavedFilterAlert } from '@/containers/list-filters/saved-filter-control.jsx';
import { useUrlParams } from '@/hooks/url/use-url-params.jsx';
import { fromAttrQuery, toAttrQuery } from '@/lib/attr.js';
import type LaunchesUrlParams from '@/types/launches-url-params.js';

export const title = 'Launches - Total Report';

function LaunchesPageContent() {
  const navigate = useNavigate();
  const { useParams } = useUrlParams();

  const { urlParams, setUrlParams } = useParams<LaunchesUrlParams>({
    page: {
      defaultValue: 1,
      constraintFn: value => Math.max(1, value),
    },
    pageSize: {
      defaultValue: 10,
      constraintFn: value => Math.max(1, value),
    },
    'name~cnt': { defaultValue: undefined },
    attr: { defaultValue: undefined },
    savedFilterId: { defaultValue: undefined },
    selectedLaunchId: { defaultValue: undefined },
  });

  const { page, pageSize, ...filtersFromUrl } = urlParams;
  const filters = {
    ...filtersFromUrl,
    attr: toAttrQuery(filtersFromUrl.attr),
  };

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <SavedFilterAlert id={urlParams.savedFilterId} type="launches" />
      <LaunchesListBlock
        pagination={{
          page,
          pageSize,
          setPage: nextPage => setUrlParams({ page: nextPage }),
          setPageSize: nextPageSize =>
            setUrlParams({ pageSize: nextPageSize, page: 1 }),
        }}
        filters={filters}
        onFiltersChange={v =>
          setUrlParams({
            ...v,
            ...((v.savedFilterId || undefined) !==
            (urlParams.savedFilterId || undefined)
              ? { page: 1 }
              : {}),
            attr: fromAttrQuery(v.attr),
          })
        }
        selection={{
          selectedId: urlParams.selectedLaunchId ?? null,
          onSelect: launchId => navigate(`/launches/${launchId}`),
        }}
      />
    </div>
  );
}

export default function LaunchesPage() {
  return <LaunchesPageContent />;
}
