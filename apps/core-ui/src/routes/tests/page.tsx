import React from "react";
import { TestsListBlock } from "@/containers/tests-list/tests-list-block.jsx";
import { fromAttrQuery, toAttrQuery } from "@/lib/attr.js";
import {
  ResizableHandle,
  ResizablePanel,
  ResizablePanelGroup,
} from "@/components/ui/resizable.jsx";
import { TestDetails } from "@/containers/test-details/test-details.jsx";
import { useUrlParams } from "@/hooks/url/use-url-params.jsx";
import TestsUrlParams from "@/types/tests-url-params.js";
import { useNavigate } from "@modern-js/runtime/router";

export const title = "Tests - Total Report";

function TestsPageContent() {
  const navigate = useNavigate();
  const { useParams } = useUrlParams();

  const { urlParams, setUrlParams } = useParams<TestsUrlParams>({
    page: { defaultValue: 1, constraintFn: (v) => Math.max(1, v) },
    pageSize: { defaultValue: 10, constraintFn: (v) => Math.max(1, v) },
    "title~cnt": { defaultValue: undefined },
    attr: { defaultValue: undefined },
    launchId: { defaultValue: undefined },
    entityTypes: { defaultValue: undefined },
    testId: { defaultValue: undefined },
    beforeTestId: { defaultValue: undefined },
    afterTestId: { defaultValue: undefined },
  });

  const { page, pageSize } = urlParams;

  // Build filters object expected by TestsListBlock
  const filters = {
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
  };

  // Resolve selected test from URL params
  const selectedTest = urlParams.testId
    ? { id: urlParams.testId, type: "test" as const }
    : urlParams.beforeTestId
      ? { id: urlParams.beforeTestId, type: "beforeTest" as const }
      : urlParams.afterTestId
        ? { id: urlParams.afterTestId, type: "afterTest" as const }
        : undefined;

  return (
    <div className="flex h-screen">
      <div className="flex-1">
        <ResizablePanelGroup
          direction="horizontal"
          className="h-full border rounded-md"
        >
          <ResizablePanel
            defaultSize={30}
            minSize={20}
            maxSize={50}
            collapsible={false}
          >
            <TestsListBlock
              pagination={{
                page,
                pageSize,
                setPage: (p) => setUrlParams({ page: p }),
                setPageSize: (s) => setUrlParams({ pageSize: s }),
              }}
              filters={filters}
              onFiltersChange={(v) => {
                const next: Record<string, any> = { ...v };
                if (v.entityTypes) next.entityTypes = v.entityTypes.join(",");
                next.attr = fromAttrQuery(v.attr);
                setUrlParams(next);
              }}
              selection={{
                selectedId: selectedTest ? selectedTest.id : null,
                onSelect: (sel) => {
                  navigate(`/tests/${sel.id}`);
                },
              }}
            />
          </ResizablePanel>
        </ResizablePanelGroup>
      </div>
    </div>
  );
}

export default function TestsPage() {
  return <TestsPageContent />;
}
