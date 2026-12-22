import { type ReactNode, useState } from 'react';
import { Button } from '@/components/ui/button.js';
import { AddFilterMenu } from './add-filter-menu.jsx';
import { FilterChip } from './filter-chip.jsx';
import type {
  ChipFilterItem,
  InlineFilterItem,
  ListFilterItem,
} from './list-filter-types.js';

export type FilterBarProps<TFilters> = {
  filters: TFilters;
  filterItems: ListFilterItem<TFilters>[];
  onFiltersChange: (filters: TFilters) => void;
  /** Controls at the end of the bar (e.g. uniqueness). */
  extras?: ReactNode;
};

/**
 * Inline filters, then a chip per added or active filter, then Add filter.
 * A chip with a value is always shown; an added chip without one stays until
 * removed or until the page unmounts.
 */
export function FilterBar<TFilters>({
  filters,
  filterItems,
  onFiltersChange,
  extras,
}: FilterBarProps<TFilters>) {
  const [added, setAdded] = useState<ReadonlySet<string>>(new Set());
  const [openChip, setOpenChip] = useState<string | null>(null);

  const inlineItems = filterItems.filter(
    (item): item is InlineFilterItem<TFilters> => item.kind === 'inline',
  );
  const chipItems = filterItems.filter(
    (item): item is ChipFilterItem<TFilters> => item.kind === 'chip',
  );
  const shownChips = chipItems.filter(
    item => added.has(item.id) || item.isFilterActive(filters),
  );
  const hasActive = filterItems.some(item => item.isFilterActive(filters));

  const showChip = (id: string) => {
    setAdded(current => new Set(current).add(id));
    setOpenChip(id);
  };

  const removeChip = (item: ChipFilterItem<TFilters>) => {
    setAdded(current => {
      const next = new Set(current);
      next.delete(item.id);
      return next;
    });
    setOpenChip(null);
    if (item.isFilterActive(filters)) {
      onFiltersChange(item.clear(filters));
    }
  };

  const clearAll = () => {
    setAdded(new Set());
    setOpenChip(null);
    onFiltersChange(
      filterItems.reduce((next, item) => item.clear(next), filters),
    );
  };

  return (
    <div className="flex flex-wrap items-center gap-2">
      {inlineItems.map(item => (
        <div key={item.id}>{item.render(filters, onFiltersChange)}</div>
      ))}
      {shownChips.map(item => (
        <FilterChip
          key={item.id}
          label={item.label}
          summary={item.isFilterActive(filters) ? item.summary(filters) : null}
          open={openChip === item.id}
          onOpenChange={open => (open ? showChip(item.id) : setOpenChip(null))}
          onRemove={() => removeChip(item)}
        >
          {item.editor(filters, onFiltersChange, () => setOpenChip(null))}
        </FilterChip>
      ))}
      {chipItems.length > 0 && (
        <AddFilterMenu
          options={chipItems}
          shown={new Set(shownChips.map(item => item.id))}
          onToggle={(id, show) => {
            const item = chipItems.find(i => i.id === id);
            if (show) {
              showChip(id);
            } else if (item) {
              removeChip(item);
            }
          }}
        />
      )}
      {(hasActive || shownChips.length > 0) && (
        <Button variant="ghost" size="sm" onClick={clearAll}>
          Clear all
        </Button>
      )}
      {extras && <div className="ml-auto">{extras}</div>}
    </div>
  );
}
