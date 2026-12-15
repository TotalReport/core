import { TestsListBlock } from "@/containers/tests-list/tests-list-block.jsx";
import type { TestUniqueness } from "@/containers/list-filters/test-entity-filters.jsx";
import { useUrlParams } from "@/hooks/url/use-url-params.jsx";
import { fromAttrQuery, toAttrQuery } from "@/lib/attr.js";
import type TestsUrlParams from "@/types/tests-url-params.js";
import { useNavigate } from "@modern-js/runtime/router";

export const title = "Tests - Total Report";

type TestsPageUrlParams = TestsUrlParams & {
  uniqueness?: string;
};

function parseUniqueness(value: string | undefined): TestUniqueness {
  if (value === "params" || value === "overall") {
    return value;
  }
  return "none";
}

function TestsPageContent() {
  const navigate = useNavigate();
  const { useParams } = useUrlParams();

  const { urlParams, setUrlParams } = useParams<TestsPageUrlParams>({
    page: { defaultValue: 1, constraintFn: (v) => Math.max(1, v) },
    pageSize: { defaultValue: 10, constraintFn: (v) => Math.max(1, v) },
    uniqueness: { defaultValue: "none" },
    "title~cnt": { defaultValue: undefined },
    attr: { defaultValue: undefined },
    launchId: { defaultValue: undefined },
    correlationId: { defaultValue: undefined },
    argumentsHash: { defaultValue: undefined },
    externalArgumentsHash: { defaultValue: undefined },
    entityTypes: { defaultValue: undefined },
    statusIds: { defaultValue: undefined },
    testId: { defaultValue: undefined },
    beforeTestId: { defaultValue: undefined },
    afterTestId: { defaultValue: undefined },
  });

  const { page, pageSize } = urlParams;
  const uniqueness = parseUniqueness(urlParams.uniqueness);

  const filters = {
    uniqueness,
    "title~cnt": urlParams["title~cnt"],
    attr: toAttrQuery(urlParams.attr),
    launchId: urlParams.launchId,
    correlationId: urlParams.correlationId,
    argumentsHash: urlParams.argumentsHash,
    externalArgumentsHash: urlParams.externalArgumentsHash,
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

  const selectedTest = urlParams.testId
    ? { id: urlParams.testId, type: "test" as const }
    : urlParams.beforeTestId
      ? { id: urlParams.beforeTestId, type: "beforeTest" as const }
      : urlParams.afterTestId
        ? { id: urlParams.afterTestId, type: "afterTest" as const }
        : undefined;

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <TestsListBlock
        pagination={{
          page,
          pageSize,
          setPage: (p) => setUrlParams({ page: p }),
          setPageSize: (s) => setUrlParams({ pageSize: s, page: 1 }),
        }}
        filters={filters}
        onFiltersChange={(next) => {
          setUrlParams({
            uniqueness:
              next.uniqueness === "none" ? undefined : next.uniqueness,
            "title~cnt": next["title~cnt"],
            launchId: next.launchId,
            correlationId: next.correlationId,
            argumentsHash: next.argumentsHash,
            externalArgumentsHash: next.externalArgumentsHash,
            entityTypes: next.entityTypes?.join(","),
            statusIds:
              next.statusIds && next.statusIds.length > 0
                ? next.statusIds.join(",")
                : undefined,
            attr: fromAttrQuery(next.attr),
            page: 1,
          });
        }}
        selection={{
          selectedId: selectedTest ? selectedTest.id : null,
          onSelect: (sel) => {
            navigate(`/tests/${sel.id}`);
          },
        }}
      />
    </div>
  );
}

export default function TestsPage() {
  return <TestsPageContent />;
}
