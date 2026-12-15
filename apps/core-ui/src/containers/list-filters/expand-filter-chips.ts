import { removeAttrFilter } from "@/lib/attr.js";
import type {
  ActiveFilterChip,
  AttrCapableFilters,
  ListFilterItem,
} from "./list-filter-types.js";

export function expandFilterChips<TFilters extends AttrCapableFilters>(
  activeFilters: ListFilterItem<TFilters>[],
  filters: TFilters,
  onFiltersChange: (params: TFilters) => void,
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
