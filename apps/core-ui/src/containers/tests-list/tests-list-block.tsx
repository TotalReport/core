import { Button } from "@/components/ui/button.js";
import { Input } from "@/components/ui/input.js";
import { FilterEditorShell } from "@/containers/list-filters/filter-editor-shell.jsx";
import { FilterSummaryCard } from "@/containers/list-filters/filter-summary-card.jsx";
import { useFindLaunch } from "@/hooks/api/launches/use-find-launch.js";
import { useFindLaunches } from "@/hooks/api/launches/use-find-launches.js";
import { TestsUrlFilters } from "@/types/tests-url-params.js";
import { Check, Filter, Search } from "lucide-react";
import { useState } from "react";
import { TestsList } from "./tests-list.jsx";

const ENTITY_TYPE_OPTIONS: {
  id: "beforeTest" | "test" | "afterTest";
  label: string;
}[] = [
  { id: "beforeTest", label: "Before Test" },
  { id: "test", label: "Test" },
  { id: "afterTest", label: "After Test" },
];

const TEST_FILTERS: FilterItem[] = [
  {
    id: "title",
    isFilterActive: (urlParams) => {
      return (
        urlParams?.["title~cnt"] !== undefined && urlParams?.["title~cnt"] !== ""
      );
    },
    view: (value, open) => (
      <FilterSummaryCard
        label="Title"
        value={value?.["title~cnt"]}
        placeholder="Filter tests by title"
        onClick={open}
      />
    ),
    editor: (value, apply, close) => (
      <TitleContainsFilterEditor value={value} apply={apply} close={close} />
    ),
  },
  {
    id: "launch",
    isFilterActive: (urlParams) => {
      return urlParams?.launchId !== undefined && urlParams?.launchId !== null;
    },
    view: (value, open) => (
      <LaunchFilterView open={open} value={value} />
    ),
    editor: (value, apply, close) => (
      <LaunchFilterEditor value={value} apply={apply} close={close} />
    ),
  },
  {
    id: "entityTypes",
    isFilterActive: (urlParams) => {
      return (
        urlParams?.entityTypes !== undefined &&
        urlParams?.entityTypes?.length > 0
      );
    },
    view: (value, open) => (
      <FilterSummaryCard
        label="Entity types"
        value={
          value?.entityTypes && value.entityTypes.length > 0
            ? value.entityTypes
                .map(
                  (t) =>
                    ENTITY_TYPE_OPTIONS.find((o) => o.id === t)?.label ?? t,
                )
                .join(", ")
            : undefined
        }
        placeholder="Filter tests by entity type"
        onClick={open}
      />
    ),
    editor: (value, apply, close) => (
      <EntityTypesFilterEditor value={value} apply={apply} close={close} />
    ),
  },
  {
    id: "attributes",
    isFilterActive: (urlParams) => {
      return (
        urlParams?.attr !== undefined &&
        urlParams.attr.length > 0
      );
    },
    view: (value, open) => (
      <FilterSummaryCard
        label="Attributes"
        value={value?.attr?.join(", ")}
        placeholder="Filter tests by key=value"
        onClick={open}
      />
    ),
    editor: (value, apply, close) => (
      <AttributesFilterEditor value={value} apply={apply} close={close} />
    ),
  },
];

export const TestsListBlock: React.FC<TestsListBlockProps> = ({
  pagination: { page, pageSize, setPage, setPageSize },
  selection: { selectedId: selectedTestId, onSelect: onTestClick },
  filters,
  onFiltersChange,
}) => {
  const [panelView, setPanelView] = useState<PanelView>(PanelView.TESTS_LIST);
  const [openFilter, setOpenFilter] = useState<string | null>(null);

  const handleFilterButtonClick = () => {
    if (panelView === PanelView.TESTS_LIST) {
      setPanelView(PanelView.FILTERS_VIEW);
    } else {
      setPanelView(PanelView.TESTS_LIST);
    }
  };

  const activeFiltersCount = TEST_FILTERS.reduce((count, f) => {
    const v = f.isFilterActive(filters);
    return count + (v ? 1 : 0);
  }, 0);

  return (
    <div className="flex flex-col h-full">
      <div className="flex items-center justify-between px-4 py-2 border-b">
        <h1 className="text-xl font-semibold">Tests</h1>
        <Button
          variant={panelView !== PanelView.TESTS_LIST ? "default" : "outline"}
          size="sm"
          onClick={handleFilterButtonClick}
        >
          <Filter className="h-4 w-4" />
          {activeFiltersCount > 0 && (
            <span className="ml-1 inline-flex items-center justify-center px-2 py-0.5 text-xs font-medium rounded-full bg-secondary text-secondary-foreground">
              {activeFiltersCount}
            </span>
          )}
        </Button>
      </div>

      {panelView === PanelView.TESTS_LIST && (
        <div className="flex min-h-0 flex-1 flex-col">
          <TestsList
            pagination={{ page, pageSize, setPage, setPageSize }}
            filters={filters}
            selection={{
              selectedId: selectedTestId ?? undefined,
              onSelect: onTestClick,
            }}
          />
        </div>
      )}

      {panelView === PanelView.FILTERS_VIEW && (
        <div className="p-4">
          <div className="space-y-3">
            {TEST_FILTERS.map((filter) => {
              const isOpen = openFilter === filter.id;

              if (!isOpen) {
                return (
                  <div key={filter.id}>
                    {filter.view(filters, () => setOpenFilter(filter.id))}
                  </div>
                );
              }

              return (
                <div key={filter.id}>
                  {filter.editor(
                    filters,
                    (v) => {
                      onFiltersChange?.(v);
                      setOpenFilter(null);
                    },
                    () => setOpenFilter(null),
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
};

function LaunchFilterView({
  open,
  value,
}: {
  open: () => void;
  value: TestsUrlFilters;
}) {
  const launchId = value?.launchId;
  const launchQuery = useFindLaunch({
    filters: { id: launchId ?? "" },
    enabled: launchId !== undefined && launchId !== null,
  });

  const summaryValue =
    launchId == null
      ? undefined
      : launchQuery.data?.body?.title || `Launch #${launchId}`;

  return (
    <FilterSummaryCard
      label="Launch"
      value={summaryValue}
      placeholder="Filter tests by launch"
      onClick={open}
    />
  );
}

function TitleContainsFilterEditor({
  value,
  apply,
  close,
}: {
  value: TestsUrlFilters;
  apply: (v: TestsUrlFilters) => void;
  close: () => void;
}) {
  const [filterValue, setFilterValue] = useState<string>(
    value?.["title~cnt"] ? value["title~cnt"] : "",
  );

  return (
    <FilterEditorShell
      title="Title"
      onClose={close}
      onClear={() => setFilterValue("")}
      onApply={() =>
        apply({ ...value, "title~cnt": filterValue || undefined })
      }
    >
      <Input
        type="text"
        placeholder="Filter by title..."
        value={filterValue}
        onChange={(e) => setFilterValue(e.target.value)}
      />
    </FilterEditorShell>
  );
}

function LaunchFilterEditor({
  value,
  apply,
  close,
}: {
  value: TestsUrlFilters;
  apply: (v: TestsUrlFilters) => void;
  close: () => void;
}) {
  const [selectedLaunch, setSelectedLaunch] = useState<
    { id: string; title: string } | undefined
  >(value?.launchId ? { id: value.launchId, title: "" } : undefined);
  const [searchTerm, setSearchTerm] = useState("");

  const launchesQuery = useFindLaunches({
    pagination: { offset: 0, limit: 50 },
    filters: { titleContains: searchTerm || undefined },
  });

  return (
    <FilterEditorShell
      title="Launch"
      onClose={close}
      onClear={() => setSelectedLaunch(undefined)}
      onApply={() =>
        apply({
          ...value,
          launchId: selectedLaunch?.id,
        })
      }
    >
      <div className="relative">
        <Search className="absolute left-2 top-2.5 h-4 w-4 text-muted-foreground" />
        <Input
          placeholder="Search launches..."
          value={searchTerm}
          onChange={(e) => setSearchTerm(e.target.value)}
          className="pl-8"
        />
      </div>

      <div className="max-h-60 overflow-y-auto space-y-2 mt-3">
        {launchesQuery.isPending && (
          <div className="text-center text-muted-foreground text-sm py-4">
            Loading launches...
          </div>
        )}

        {launchesQuery.isError && (
          <div className="text-center text-destructive text-sm py-4">
            Error loading launches
          </div>
        )}

        {launchesQuery.data?.body.items.map((launch) => (
          <div
            key={launch.id}
            className={`p-3 border rounded-md cursor-pointer transition-colors ${
              selectedLaunch?.id === launch.id
                ? "border-primary bg-accent/30"
                : "hover:bg-accent"
            }`}
            onClick={() =>
              setSelectedLaunch({ id: launch.id, title: launch.title })
            }
          >
            <div className="flex items-center justify-between">
              <p className="text-sm font-medium truncate">{launch.title}</p>
              {selectedLaunch?.id === launch.id && (
                <Check className="h-4 w-4 text-primary" />
              )}
            </div>
          </div>
        ))}

        {launchesQuery.data?.body.items.length === 0 &&
          !launchesQuery.isPending && (
            <div className="text-center text-muted-foreground text-sm py-4">
              No launches found
            </div>
          )}
      </div>
    </FilterEditorShell>
  );
}

function EntityTypesFilterEditor({
  value,
  apply,
  close,
}: {
  value: TestsUrlFilters;
  apply: (v: TestsUrlFilters) => void;
  close: () => void;
}) {
  const [selected, setSelected] = useState<
    ("beforeTest" | "test" | "afterTest")[]
  >(value?.entityTypes ? value.entityTypes : []);

  const toggle = (t: "beforeTest" | "test" | "afterTest") => {
    setSelected((s) =>
      s.includes(t) ? s.filter((x) => x !== t) : [...s, t],
    );
  };

  return (
    <FilterEditorShell
      title="Entity types"
      onClose={close}
      onClear={() => setSelected([])}
      onApply={() =>
        apply({
          ...value,
          entityTypes: selected.length > 0 ? selected : undefined,
        })
      }
    >
      <div className="space-y-2">
        {ENTITY_TYPE_OPTIONS.map((option) => (
          <label key={option.id} className="flex items-center gap-2">
            <input
              type="checkbox"
              checked={selected.includes(option.id)}
              onChange={() => toggle(option.id)}
            />
            <span className="text-sm">{option.label}</span>
          </label>
        ))}
      </div>
    </FilterEditorShell>
  );
}

function AttributesFilterEditor({
  value,
  apply,
  close,
}: {
  value: TestsUrlFilters;
  apply: (v: TestsUrlFilters) => void;
  close: () => void;
}) {
  const [filterValue, setFilterValue] = useState<string>(
    value?.attr?.join("\n") ?? "",
  );

  return (
    <FilterEditorShell
      title="Attributes"
      onClose={close}
      onClear={() => setFilterValue("")}
      onApply={() => {
        const attributes = filterValue
          .split("\n")
          .map((line) => line.trim())
          .filter((line) => line.length > 0);
        apply({
          ...value,
          attr: attributes.length > 0 ? attributes : undefined,
        });
      }}
    >
      <textarea
        className="flex min-h-20 w-full rounded-md border border-input bg-transparent px-3 py-2 text-sm shadow-xs outline-none focus-visible:border-ring focus-visible:ring-ring/50 focus-visible:ring-[3px]"
        placeholder={"owner=qa\nflaky"}
        value={filterValue}
        onChange={(e) => setFilterValue(e.target.value)}
      />
      <p className="text-xs text-muted-foreground">
        One attribute per line. Use key=value, or a bare value for a tag.
      </p>
    </FilterEditorShell>
  );
}

export type SelectedTest = {
  id: string;
  type: "test" | "beforeTest" | "afterTest";
};

interface TestsListBlockProps {
  pagination: {
    page: number;
    pageSize: number;
    setPage: (page: number) => void;
    setPageSize: (pageSize: number) => void;
  };
  filters: TestsUrlFilters;
  onFiltersChange: (params: Partial<TestsUrlFilters>) => void;
  selection: {
    selectedId: string | null;
    onSelect: (testId: SelectedTest) => void;
  };
}

enum PanelView {
  TESTS_LIST,
  FILTERS_VIEW,
}

type FilterItem<TParams extends TestsUrlFilters = TestsUrlFilters> = {
  id: string;
  isFilterActive: (urlParams?: TParams) => boolean;
  view: (filters: TParams, openEditor: () => void) => React.ReactNode;
  editor: (
    filters: TParams,
    apply: (v: TParams) => void,
    close: () => void,
  ) => React.ReactNode;
};

export default TestsListBlock;
