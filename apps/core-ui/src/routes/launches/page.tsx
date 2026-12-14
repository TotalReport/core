import { LaunchesListBlock } from "@/containers/launches-list/launches-list-block.jsx";
import { useUrlParams } from "@/hooks/url/use-url-params.jsx";
import { fromAttrQuery, toAttrQuery } from "@/lib/attr.js";
import LaunchesUrlParams from "@/types/launches-url-params.js";
import { useNavigate } from "@modern-js/runtime/router";

export const title = "Launches - Total Report";

function LaunchesPageContent() {
  const navigate = useNavigate();
  const { useParams } = useUrlParams();

  const { urlParams, setUrlParams } = useParams<LaunchesUrlParams>({
    page: {
      defaultValue: 1,
      constraintFn: (value) => Math.max(1, value),
    },
    pageSize: {
      defaultValue: 10,
      constraintFn: (value) => Math.max(1, value),
    },
    "title~cnt": { defaultValue: undefined },
    attr: { defaultValue: undefined },
    selectedLaunchId: { defaultValue: undefined },
  });

  const { page, pageSize, ...filtersFromUrl } = urlParams;
  const filters = {
    ...filtersFromUrl,
    attr: toAttrQuery(filtersFromUrl.attr),
  };

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <LaunchesListBlock
        pagination={{
          page,
          pageSize,
          setPage: (nextPage) => setUrlParams({ page: nextPage }),
          setPageSize: (nextPageSize) =>
            setUrlParams({ pageSize: nextPageSize, page: 1 }),
        }}
        filters={filters}
        onFiltersChange={(v) =>
          setUrlParams({
            ...v,
            attr: fromAttrQuery(v.attr),
          })
        }
        selection={{
          selectedId: urlParams.selectedLaunchId ?? null,
          onSelect: (launchId) => navigate(`/launches/${launchId}`),
        }}
      />
    </div>
  );
}

export default function LaunchesPage() {
  return <LaunchesPageContent />;
}
