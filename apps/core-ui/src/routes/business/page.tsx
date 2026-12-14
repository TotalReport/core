import { BusinessTree } from "@/containers/business-tree/business-tree.jsx";
import { useUrlParams } from "@/hooks/url/use-url-params.jsx";
import { fromAttrQuery, toAttrQuery } from "@/lib/attr.js";
import type { TestsUrlFilters } from "@/types/tests-url-params.js";

export const title = "Business - Total Report";

type BusinessUrlParams = {
  "title~cnt"?: string;
  attr?: string;
  launchId?: string;
  entityTypes?: string;
  statusIds?: string;
};

function BusinessPageContent() {
  const { useParams } = useUrlParams();

  const { urlParams, setUrlParams } = useParams<BusinessUrlParams>({
    "title~cnt": { defaultValue: undefined },
    attr: { defaultValue: undefined },
    launchId: { defaultValue: undefined },
    entityTypes: { defaultValue: undefined },
    statusIds: { defaultValue: undefined },
  });

  const filters: TestsUrlFilters = {
    "title~cnt": urlParams["title~cnt"],
    attr: toAttrQuery(urlParams.attr),
    launchId: urlParams.launchId,
    entityTypes: urlParams.entityTypes
      ? (urlParams.entityTypes.split(",") as (
          | "beforeTest"
          | "test"
          | "afterTest"
        )[])
      : undefined,
    statusIds: urlParams.statusIds
      ? urlParams.statusIds.split(",").filter(Boolean)
      : undefined,
  };

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <BusinessTree
        filters={filters}
        onFiltersChange={(next) => {
          setUrlParams({
            "title~cnt": next["title~cnt"],
            launchId: next.launchId,
            entityTypes: next.entityTypes?.join(","),
            statusIds:
              next.statusIds && next.statusIds.length > 0
                ? next.statusIds.join(",")
                : undefined,
            attr: fromAttrQuery(next.attr),
          });
        }}
      />
    </div>
  );
}

export default function BusinessPage() {
  return <BusinessPageContent />;
}
