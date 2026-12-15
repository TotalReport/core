import { Button } from "@/components/ui/button.js";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet.js";
import { DismissibleFilterChip } from "@/containers/list-filters/dismissible-filter-chip.jsx";
import { expandFilterChips } from "@/containers/list-filters/expand-filter-chips.js";
import type {
  ActiveFilterChip,
  AttrCapableFilters,
  ListFilterItem,
} from "@/containers/list-filters/list-filter-types.js";
import { Filter } from "lucide-react";
import { ReactNode, useState } from "react";

export type ListFiltersChromeProps<TFilters extends AttrCapableFilters> = {
  title: string;
  sheetDescription: string;
  filters: TFilters;
  filterItems: ListFilterItem<TFilters>[];
  onFiltersChange: (params: TFilters) => void;
  /** Extra chips rendered before attribute/filter chips (e.g. uniqueness). */
  extraChips?: ActiveFilterChip[];
  /** Content rendered at the top of the filters sheet (e.g. uniqueness editor). */
  renderSheetLeading?: (ctx: {
    openFilter: string | null;
    setOpenFilter: (id: string | null) => void;
  }) => ReactNode;
  children: ReactNode;
};

export function ListFiltersChrome<TFilters extends AttrCapableFilters>({
  title,
  sheetDescription,
  filters,
  filterItems,
  onFiltersChange,
  extraChips = [],
  renderSheetLeading,
  children,
}: ListFiltersChromeProps<TFilters>) {
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [openFilter, setOpenFilter] = useState<string | null>(null);

  const activeFilters = filterItems.filter((f) => f.isFilterActive(filters));
  const activeChips = expandFilterChips(
    activeFilters,
    filters,
    onFiltersChange,
  );
  const chipCount = activeChips.length + extraChips.length;

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <div className="flex items-center gap-3 border-b px-4 py-3">
        <div className="min-w-0 flex-1">
          <h1 className="text-lg font-semibold tracking-tight">{title}</h1>
          {chipCount > 0 && (
            <div className="mt-2 flex flex-wrap gap-1.5">
              {extraChips.map((chip) => (
                <DismissibleFilterChip
                  key={chip.key}
                  label={chip.label}
                  onClear={chip.clear}
                />
              ))}
              {activeChips.map((chip) => (
                <DismissibleFilterChip
                  key={chip.key}
                  label={chip.label}
                  onClear={chip.clear}
                />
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
            {renderSheetLeading?.({ openFilter, setOpenFilter })}
            {filterItems.map((filter) => {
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
