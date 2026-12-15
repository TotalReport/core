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
import { removeAttrFilter } from "@/lib/attr.js";
import { TestsUrlFilters } from "@/types/tests-url-params.js";
import type {
  BusinessTreeUniqueness,
  TestUniqueness,
} from "@total-report/core-contract/tests";
import { Check, Filter, Search, X } from "lucide-react";
import { ReactNode, useState } from "react";

export type { BusinessTreeUniqueness, TestUniqueness };

const UNIQUENESS_LABELS: Record<TestUniqueness, string> = {
  none: "No uniqueness",
  params: "Unique params",
  overall: "Unique overall",
};

const ENTITY_TYPE_OPTIONS: {
  id: "beforeTest" | "test" | "afterTest";
  label: string;
}[] = [
  { id: "beforeTest", label: "Before Test" },
  { id: "test", label: "Test" },
  { id: "afterTest", label: "After Test" },
];

type FilterItem<TParams extends TestsUrlFilters = TestsUrlFilters> = {
  id: string;
  isFilterActive: (urlParams?: TParams) => boolean;
  chipLabel: (filters: TParams) => string;
  clear: (filters: TParams) => TParams;
  view: (filters: TParams, openEditor: () => void) => ReactNode;
  editor: (
    filters: TParams,
    apply: (v: TParams) => void,
    close: () => void,
  ) => ReactNode;
};

type ActiveFilterChip = {
  key: string;
  label: string;
  clear: () => void;
};

function expandFilterChips(
  activeFilters: FilterItem[],
  filters: TestsUrlFilters,
  onFiltersChange: (params: TestsUrlFilters) => void,
): ActiveFilterChip[] {
  return activeFilters.flatMap((filter) => {
    if (filter.id === "attributes") {
      return (filters.attr ?? []).map((attr) => ({
        key: `attr:${attr}`,
        label: attr,
        clear: () =>
          onFiltersChange({
            ...filters,
            attr: removeAttrFilter(filters.attr, attr),
          }),
      }));
    }

    return [
      {
        key: filter.id,
        label: filter.chipLabel(filters),
        clear: () => onFiltersChange(filter.clear(filters)),
      },
    ];
  });
}

const TEST_ENTITY_FILTERS: FilterItem[] = [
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
    id: "correlationId",
    isFilterActive: (urlParams) =>
      urlParams?.correlationId !== undefined && urlParams?.correlationId !== "",
    chipLabel: (filters) => `Correlation: ${filters.correlationId}`,
    clear: (filters) => ({ ...filters, correlationId: undefined }),
    view: (value, open) => (
      <FilterSummaryCard
        label="Correlation ID"
        value={value?.correlationId}
        placeholder="Filter tests by correlation ID"
        onClick={open}
      />
    ),
    editor: (value, apply, close) => (
      <CorrelationIdFilterEditor value={value} apply={apply} close={close} />
    ),
  },
  {
    id: "argumentsHash",
    isFilterActive: (urlParams) =>
      urlParams?.argumentsHash !== undefined &&
      urlParams?.argumentsHash !== "",
    chipLabel: (filters) => `Args hash: ${filters.argumentsHash}`,
    clear: (filters) => ({ ...filters, argumentsHash: undefined }),
    view: (value, open) => (
      <FilterSummaryCard
        label="Arguments hash"
        value={value?.argumentsHash}
        placeholder="Filter tests by arguments hash"
        onClick={open}
      />
    ),
    editor: (value, apply, close) => (
      <HashFilterEditor
        title="Arguments hash"
        field="argumentsHash"
        value={value}
        apply={apply}
        close={close}
      />
    ),
  },
  {
    id: "externalArgumentsHash",
    isFilterActive: (urlParams) =>
      urlParams?.externalArgumentsHash !== undefined &&
      urlParams?.externalArgumentsHash !== "",
    chipLabel: (filters) => `Ext. hash: ${filters.externalArgumentsHash}`,
    clear: (filters) => ({ ...filters, externalArgumentsHash: undefined }),
    view: (value, open) => (
      <FilterSummaryCard
        label="External arguments hash"
        value={value?.externalArgumentsHash}
        placeholder="Filter tests by external arguments hash"
        onClick={open}
      />
    ),
    editor: (value, apply, close) => (
      <HashFilterEditor
        title="External arguments hash"
        field="externalArgumentsHash"
        value={value}
        apply={apply}
        close={close}
      />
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

type UniquenessControl = {
  value: TestUniqueness;
  onChange: (value: TestUniqueness) => void;
  /** When true, offer "No uniqueness" (tests list). Business tree omits it. */
  allowNone?: boolean;
  /** Value used when clearing the chip / Clear in editor. */
  defaultValue?: TestUniqueness;
};

type TestEntityFiltersChromeProps = {
  title: string;
  sheetDescription: string;
  filters: TestsUrlFilters;
  onFiltersChange: (params: TestsUrlFilters) => void;
  uniqueness?: UniquenessControl;
  children: ReactNode;
};

export function TestEntityFiltersChrome({
  title,
  sheetDescription,
  filters,
  onFiltersChange,
  uniqueness,
  children,
}: TestEntityFiltersChromeProps) {
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [openFilter, setOpenFilter] = useState<string | null>(null);
  const activeFilters = TEST_ENTITY_FILTERS.filter((f) =>
    f.isFilterActive(filters),
  );
  const uniquenessDefault =
    uniqueness?.defaultValue ?? (uniqueness?.allowNone ? "none" : "params");
  const uniquenessChipVisible =
    uniqueness !== undefined && uniqueness.value !== uniquenessDefault;
  const activeChips = expandFilterChips(activeFilters, filters, onFiltersChange);
  const chipCount =
    activeChips.length + (uniquenessChipVisible ? 1 : 0);

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <div className="flex items-center gap-3 border-b px-4 py-3">
        <div className="min-w-0 flex-1">
          <h1 className="text-lg font-semibold tracking-tight">{title}</h1>
          {chipCount > 0 && (
            <div className="mt-2 flex flex-wrap gap-1.5">
              {uniquenessChipVisible ? (
                <Badge variant="secondary" className="gap-1 pr-1">
                  <span className="max-w-48 truncate">
                    {UNIQUENESS_LABELS[uniqueness.value]}
                  </span>
                  <button
                    type="button"
                    className="rounded-sm p-0.5 hover:bg-muted"
                    aria-label="Reset uniqueness filter"
                    onClick={() => uniqueness.onChange(uniquenessDefault)}
                  >
                    <X className="size-3" />
                  </button>
                </Badge>
              ) : null}
              {activeChips.map((chip) => (
                <Badge
                  key={chip.key}
                  variant="secondary"
                  className="gap-1 pr-1"
                >
                  <span className="max-w-48 truncate">{chip.label}</span>
                  <button
                    type="button"
                    className="rounded-sm p-0.5 hover:bg-muted"
                    aria-label={`Clear ${chip.label} filter`}
                    onClick={chip.clear}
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
          {chipCount > 0 && (
            <span className="ml-1 inline-flex min-w-5 items-center justify-center rounded-full bg-primary px-1.5 text-[10px] font-medium text-primary-foreground">
              {chipCount}
            </span>
          )}
        </Button>
      </div>

      <div className="flex min-h-0 flex-1 flex-col">{children}</div>

      <Sheet open={filtersOpen} onOpenChange={setFiltersOpen}>
        <SheetContent side="right" className="w-full sm:max-w-md">
          <SheetHeader>
            <SheetTitle>Filters</SheetTitle>
            <SheetDescription>{sheetDescription}</SheetDescription>
          </SheetHeader>
          <div className="mt-4 space-y-3 overflow-y-auto px-1 pb-6">
            {uniqueness ? (
              openFilter === "uniqueness" ? (
                <UniquenessFilterEditor
                  value={uniqueness.value}
                  allowNone={uniqueness.allowNone === true}
                  defaultValue={uniquenessDefault}
                  apply={(v) => {
                    uniqueness.onChange(v);
                    setOpenFilter(null);
                  }}
                  close={() => setOpenFilter(null)}
                />
              ) : (
                <FilterSummaryCard
                  label="Uniqueness"
                  value={UNIQUENESS_LABELS[uniqueness.value]}
                  placeholder={UNIQUENESS_LABELS[uniquenessDefault]}
                  onClick={() => setOpenFilter("uniqueness")}
                />
              )
            ) : null}
            {TEST_ENTITY_FILTERS.map((filter) => {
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
                      onFiltersChange(v);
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
}

function UniquenessFilterEditor({
  value,
  apply,
  close,
  allowNone,
  defaultValue,
}: {
  value: TestUniqueness;
  apply: (v: TestUniqueness) => void;
  close: () => void;
  allowNone: boolean;
  defaultValue: TestUniqueness;
}) {
  const [selected, setSelected] = useState<TestUniqueness>(value);

  return (
    <FilterEditorShell
      title="Uniqueness"
      onClose={close}
      onClear={() => setSelected(defaultValue)}
      onApply={() => apply(selected)}
    >
      <div className="space-y-2">
        {allowNone ? (
          <label className="flex items-start gap-2">
            <input
              type="radio"
              name="uniqueness"
              checked={selected === "none"}
              onChange={() => setSelected("none")}
              className="mt-1"
            />
            <span>
              <span className="block text-sm font-medium">No uniqueness</span>
              <span className="block text-xs text-muted-foreground">
                Show every matching test entity.
              </span>
            </span>
          </label>
        ) : null}
        <label className="flex items-start gap-2">
          <input
            type="radio"
            name="uniqueness"
            checked={selected === "params"}
            onChange={() => setSelected("params")}
            className="mt-1"
          />
          <span>
            <span className="block text-sm font-medium">Unique params</span>
            <span className="block text-xs text-muted-foreground">
              One row per correlation ID + arguments hash
              {allowNone ? "" : " (default)"}.
            </span>
          </span>
        </label>
        <label className="flex items-start gap-2">
          <input
            type="radio"
            name="uniqueness"
            checked={selected === "overall"}
            onChange={() => setSelected("overall")}
            className="mt-1"
          />
          <span>
            <span className="block text-sm font-medium">Unique overall</span>
            <span className="block text-xs text-muted-foreground">
              Also include external arguments hash.
            </span>
          </span>
        </label>
      </div>
    </FilterEditorShell>
  );
}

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

function CorrelationIdFilterEditor({
  value,
  apply,
  close,
}: {
  value: TestsUrlFilters;
  apply: (v: TestsUrlFilters) => void;
  close: () => void;
}) {
  const [filterValue, setFilterValue] = useState<string>(
    value?.correlationId ?? "",
  );

  return (
    <FilterEditorShell
      title="Correlation ID"
      onClose={close}
      onClear={() => setFilterValue("")}
      onApply={() =>
        apply({
          ...value,
          correlationId: filterValue.trim() || undefined,
        })
      }
    >
      <Input
        type="text"
        placeholder="UUID correlation ID…"
        value={filterValue}
        onChange={(e) => setFilterValue(e.target.value)}
      />
      <p className="text-xs text-muted-foreground">
        Exact match on the test correlation ID (same logical test across
        launches).
      </p>
    </FilterEditorShell>
  );
}

function HashFilterEditor({
  title,
  field,
  value,
  apply,
  close,
}: {
  title: string;
  field: "argumentsHash" | "externalArgumentsHash";
  value: TestsUrlFilters;
  apply: (v: TestsUrlFilters) => void;
  close: () => void;
}) {
  const [filterValue, setFilterValue] = useState<string>(value?.[field] ?? "");

  return (
    <FilterEditorShell
      title={title}
      onClose={close}
      onClear={() => setFilterValue("")}
      onApply={() =>
        apply({
          ...value,
          [field]: filterValue.trim() || undefined,
        })
      }
    >
      <Input
        type="text"
        placeholder="Hash value…"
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

      <div className="mt-3 max-h-60 space-y-2 overflow-y-auto">
        {launchesQuery.isPending && (
          <div className="py-4 text-center text-sm text-muted-foreground">
            Loading launches...
          </div>
        )}

        {launchesQuery.isError && (
          <div className="py-4 text-center text-sm text-destructive">
            Error loading launches
          </div>
        )}

        {launchesQuery.data?.body.items.map((launch) => (
          <div
            key={launch.id}
            className={`cursor-pointer rounded-md border p-3 transition-colors ${
              selectedLaunch?.id === launch.id
                ? "border-primary bg-accent/30"
                : "hover:bg-accent"
            }`}
            onClick={() =>
              setSelectedLaunch({ id: launch.id, title: launch.title })
            }
          >
            <div className="flex items-center justify-between">
              <p className="truncate text-sm font-medium">{launch.title}</p>
              {selectedLaunch?.id === launch.id && (
                <Check className="h-4 w-4 text-primary" />
              )}
            </div>
          </div>
        ))}

        {launchesQuery.data?.body.items.length === 0 &&
          !launchesQuery.isPending && (
            <div className="py-4 text-center text-sm text-muted-foreground">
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
