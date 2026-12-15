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
import { LaunchesUrlFilters } from "@/types/launches-url-params.js";
import { Filter, X } from "lucide-react";
import { useState } from "react";
import { appendAttrFilter, removeAttrFilter } from "@/lib/attr.js";
import LaunchesList from "./launches-list.jsx";

type ActiveFilterChip = {
  key: string;
  label: string;
  clear: () => void;
};

function expandFilterChips(
  activeFilters: FilterItem[],
  filters: LaunchesUrlFilters,
  onFiltersChange: (params: Partial<LaunchesUrlFilters>) => void,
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

const LAUNCH_FILTERS: FilterItem[] = [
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
        placeholder="Filter launches by title"
        onClick={open}
      />
    ),
    editor: (value, apply, close) => (
      <TitleContainsFilterEditor value={value} apply={apply} close={close} />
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
        placeholder="Filter launches by key=value"
        onClick={open}
      />
    ),
    editor: (value, apply, close) => (
      <AttributesFilterEditor value={value} apply={apply} close={close} />
    ),
  },
];

export const LaunchesListBlock: React.FC<LaunchesListBlockProps> = ({
  pagination: { page, pageSize, setPage, setPageSize },
  selection: { selectedId: selectedLaunchId, onSelect: onLaunchClick },
  filters,
  onFiltersChange,
}) => {
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [openFilter, setOpenFilter] = useState<string | null>(null);

  const activeFilters = LAUNCH_FILTERS.filter((f) => f.isFilterActive(filters));
  const activeChips = expandFilterChips(
    activeFilters,
    filters,
    (next) => onFiltersChange?.(next),
  );

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <div className="flex items-center gap-3 border-b px-4 py-3">
        <div className="min-w-0 flex-1">
          <h1 className="text-lg font-semibold tracking-tight">Launches</h1>
          {activeChips.length > 0 && (
            <div className="mt-2 flex flex-wrap gap-1.5">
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
          {activeChips.length > 0 && (
            <span className="ml-1 inline-flex min-w-5 items-center justify-center rounded-full bg-primary px-1.5 text-[10px] font-medium text-primary-foreground">
              {activeChips.length}
            </span>
          )}
        </Button>
      </div>

      <div className="flex min-h-0 flex-1 flex-col">
        <LaunchesList
          pagination={{ page, pageSize, setPage, setPageSize }}
          filters={filters}
          selection={{
            selectedId: selectedLaunchId ?? undefined,
            onSelect: onLaunchClick,
          }}
          onAttributeClick={(attribute) =>
            onFiltersChange?.({
              ...filters,
              attr: appendAttrFilter(filters.attr, attribute),
            })
          }
        />
      </div>

      <Sheet open={filtersOpen} onOpenChange={setFiltersOpen}>
        <SheetContent side="right" className="w-full sm:max-w-md">
          <SheetHeader>
            <SheetTitle>Filters</SheetTitle>
            <SheetDescription>
              Narrow the launches list by title or attributes.
            </SheetDescription>
          </SheetHeader>
          <div className="mt-4 space-y-3 overflow-y-auto px-1 pb-6">
            {LAUNCH_FILTERS.map((filter) => {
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

function TitleContainsFilterEditor({
  value,
  apply,
  close,
}: {
  value: LaunchesUrlFilters;
  apply: (v: LaunchesUrlFilters) => void;
  close: () => void;
}) {
  const [filterValue, setFilterValue] = useState(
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

function AttributesFilterEditor({
  value,
  apply,
  close,
}: {
  value: LaunchesUrlFilters;
  apply: (v: LaunchesUrlFilters) => void;
  close: () => void;
}) {
  const [filterValue, setFilterValue] = useState(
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
        className="flex min-h-20 w-full rounded-md border border-input bg-transparent px-3 py-2 text-sm shadow-xs outline-none focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/50"
        placeholder={"env=prod\nnightly"}
        value={filterValue}
        onChange={(e) => setFilterValue(e.target.value)}
      />
      <p className="text-xs text-muted-foreground">
        One attribute per line. Use key=value, or a bare value for a tag.
      </p>
    </FilterEditorShell>
  );
}

interface LaunchesListBlockProps {
  pagination: {
    page: number;
    pageSize: number;
    setPage: (page: number) => void;
    setPageSize: (pageSize: number) => void;
  };
  filters: LaunchesUrlFilters;
  onFiltersChange: (params: Partial<LaunchesUrlFilters>) => void;
  selection: {
    selectedId: string | null;
    onSelect: (launchId: string) => void;
  };
}

type FilterItem<TParams extends LaunchesUrlFilters = LaunchesUrlFilters> = {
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
