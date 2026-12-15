import { BusinessTree } from "@/containers/business-tree/business-tree.jsx";
import type { BusinessTreeUniqueness } from "@/containers/list-filters/test-entity-filters.jsx";
import { useUrlParams } from "@/hooks/url/use-url-params.jsx";
import { fromAttrQuery, toAttrQuery } from "@/lib/attr.js";

export const title = "Business - Total Report";

type BusinessUrlParams = {
  uniqueness?: string;
  "title~cnt"?: string;
  attr?: string;
  launchId?: string;
  correlationId?: string;
  entityTypes?: string;
  statusIds?: string;
};

function parseUniqueness(value: string | undefined): BusinessTreeUniqueness {
  return value === "overall" ? "overall" : "params";
}

function BusinessPageContent() {
  const { useParams } = useUrlParams();

  const { urlParams, setUrlParams } = useParams<BusinessUrlParams>({
    uniqueness: { defaultValue: "params" },
    "title~cnt": { defaultValue: undefined },
    attr: { defaultValue: undefined },
    launchId: { defaultValue: undefined },
    correlationId: { defaultValue: undefined },
    entityTypes: { defaultValue: undefined },
    statusIds: { defaultValue: undefined },
  });

  const uniqueness = parseUniqueness(urlParams.uniqueness);

  const filters = {
    uniqueness,
    "title~cnt": urlParams["title~cnt"],
    attr: toAttrQuery(urlParams.attr),
    launchId: urlParams.launchId,
    correlationId: urlParams.correlationId,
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
            uniqueness:
              next.uniqueness === "params" ? undefined : next.uniqueness,
            "title~cnt": next["title~cnt"],
            launchId: next.launchId,
            correlationId: next.correlationId,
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
