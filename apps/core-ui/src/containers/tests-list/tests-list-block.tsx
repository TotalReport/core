import { Badge } from "@/components/ui/badge.js";
import { Button } from "@/components/ui/button.js";
import { Input } from "@/components/ui/input.js";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet.js";
import { FilterEditorShell } from "@/containers/list-filters/filter-editor-shell.jsx";
import { FilterSummaryCard } from "@/containers/list-filters/filter-summary-card.jsx";
import { useFindLaunch } from "@/hooks/api/launches/use-find-launch.js";
import { useFindLaunches } from "@/hooks/api/launches/use-find-launches.js";
import { TestsUrlFilters } from "@/types/tests-url-params.js";
import { Check, Filter, Search, X } from "lucide-react";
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
    isFilterActive: (urlParams) =>
      urlParams?.["title~cnt"] !== undefined && urlParams?.["title~cnt"] !== "",
    chipLabel: (filters) => `Title: ${filters["title~cnt"]}`,
    clear: (filters) => ({ ...filters, "title~cnt": undefined }),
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
    isFilterActive: (urlParams) =>
      urlParams?.launchId !== undefined && urlParams?.launchId !== null,
    chipLabel: (filters) => `Launch: ${filters.launchId}`,
    clear: (filters) => ({ ...filters, launchId: undefined }),
    view: (value, open) => <LaunchFilterView open={open} value={value} />,
    editor: (value, apply, close) => (
      <LaunchFilterEditor value={value} apply={apply} close={close} />
    ),
  },
  {
    id: "entityTypes",
    isFilterActive: (urlParams) =>
      urlParams?.entityTypes !== undefined &&
      urlParams?.entityTypes?.length > 0,
    chipLabel: (filters) =>
      `Types: ${filters.entityTypes
        ?.map((t) => ENTITY_TYPE_OPTIONS.find((o) => o.id === t)?.label ?? t)
        .join(", ")}`,
    clear: (filters) => ({ ...filters, entityTypes: undefined }),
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
    isFilterActive: (urlParams) =>
      urlParams?.attr !== undefined && urlParams.attr.length > 0,
    chipLabel: (filters) => `Attrs: ${filters.attr?.join(", ")}`,
    clear: (filters) => ({ ...filters, attr: undefined }),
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
  {
    id: "statusIds",
    isFilterActive: (urlParams) =>
      urlParams?.statusIds !== undefined && urlParams.statusIds.length > 0,
    chipLabel: (filters) => `Statuses: ${filters.statusIds?.join(", ")}`,
    clear: (filters) => ({ ...filters, statusIds: undefined }),
    view: (value, open) => (
      <FilterSummaryCard
        label="Statuses"
        value={
          value?.statusIds && value.statusIds.length > 0
            ? value.statusIds.join(", ")
            : undefined
        }
        placeholder="Filter tests by status"
        onClick={open}
      />
    ),
    editor: (value, apply, close) => (
      <StatusIdsFilterEditor value={value} apply={apply} close={close} />
    ),
  },
];

export const TestsListBlock: React.FC<TestsListBlockProps> = ({
  pagination: { page, pageSize, setPage, setPageSize },
  selection: { selectedId: selectedTestId, onSelect: onTestClick },
  filters,
  onFiltersChange,
}) => {
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [openFilter, setOpenFilter] = useState<string | null>(null);
  const activeFilters = TEST_FILTERS.filter((f) => f.isFilterActive(filters));

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <div className="flex items-center gap-3 border-b px-4 py-3">
        <div className="min-w-0 flex-1">
          <h1 className="text-lg font-semibold tracking-tight">Tests</h1>
          {activeFilters.length > 0 && (
            <div className="mt-2 flex flex-wrap gap-1.5">
              {activeFilters.map((filter) => (
                <Badge
                  key={filter.id}
                  variant="secondary"
                  className="gap-1 pr-1"
                >
                  <span className="max-w-48 truncate">
                    {filter.chipLabel(filters)}
                  </span>
                  <button
                    type="button"
                    className="rounded-sm p-0.5 hover:bg-muted"
                    aria-label={`Clear ${filter.id} filter`}
                    onClick={() => onFiltersChange?.(filter.clear(filters))}
                  >
                    <X className="size-3" />
                  </button>
                </Badge>
              ))}
            </div>
          )}
        </div>
        <Button
          variant="outline"
          size="sm"
          onClick={() => setFiltersOpen(true)}
        >
          <Filter className="size-4" />
          Filters
          {activeFilters.length > 0 && (
            <span className="ml-1 inline-flex min-w-5 items-center justify-center rounded-full bg-primary px-1.5 text-[10px] font-medium text-primary-foreground">
              {activeFilters.length}
            </span>
          )}
        </Button>
      </div>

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

      <Sheet open={filtersOpen} onOpenChange={setFiltersOpen}>
        <SheetContent side="right" className="w-full sm:max-w-md">
          <SheetHeader>
            <SheetTitle>Filters</SheetTitle>
            <SheetDescription>
              Narrow the tests list by title, launch, type, or attributes.
            </SheetDescription>
          </SheetHeader>
          <div className="mt-4 space-y-3 overflow-y-auto px-1 pb-6">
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
        </SheetContent>
      </Sheet>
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

function StatusIdsFilterEditor({
  value,
  apply,
  close,
}: {
  value: TestsUrlFilters;
  apply: (v: TestsUrlFilters) => void;
  close: () => void;
}) {
  const [filterValue, setFilterValue] = useState<string>(
    value?.statusIds?.join(", ") ?? "",
  );

  return (
    <FilterEditorShell
      title="Statuses"
      onClose={close}
      onClear={() => setFilterValue("")}
      onApply={() => {
        const statusIds = filterValue
          .split(",")
          .map((id) => id.trim())
          .filter((id) => id.length > 0);
        apply({
          ...value,
          statusIds: statusIds.length > 0 ? statusIds : undefined,
        });
      }}
    >
      <Input
        placeholder="PS, FL, PW"
        value={filterValue}
        onChange={(e) => setFilterValue(e.target.value)}
      />
      <p className="text-xs text-muted-foreground">
        Comma-separated status IDs (set automatically from launch statistics
        links).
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

type FilterItem<TParams extends TestsUrlFilters = TestsUrlFilters> = {
  id: string;
  isFilterActive: (urlParams?: TParams) => boolean;
  chipLabel: (filters: TParams) => string;
  clear: (filters: TParams) => TParams;
  view: (filters: TParams, openEditor: () => void) => React.ReactNode;
  editor: (
    filters: TParams,
    apply: (v: TParams) => void,
    close: () => void,
  ) => React.ReactNode;
};

export default TestsListBlock;
