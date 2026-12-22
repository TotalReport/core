import type { ReactNode } from 'react';

type ListFilterItemBase<TFilters> = {
  id: string;
  isFilterActive: (filters: TFilters) => boolean;
  clear: (filters: TFilters) => TFilters;
};

/** Always visible on the filter bar (e.g. the name search). */
export type InlineFilterItem<TFilters> = ListFilterItemBase<TFilters> & {
  kind: 'inline';
  render: (filters: TFilters, apply: (next: TFilters) => void) => ReactNode;
};

/**
 * Added from the Add filter dropdown. Stays on the bar as a chip that shows
 * `label: summary` and opens `editor` in a dropdown.
 */
export type ChipFilterItem<TFilters> = ListFilterItemBase<TFilters> & {
  kind: 'chip';
  label: string;
  /**
   * Heading in the Add filter dropdown, e.g. `Launch` for filters on the launch
   * a test belongs to. Groups follow the order of their first item.
   */
  group?: string;
  /** Applied value for the chip. May be a component that loads names. */
  summary: (filters: TFilters) => ReactNode;
  editor: (
    filters: TFilters,
    apply: (next: TFilters) => void,
    close: () => void,
  ) => ReactNode;
};

export type ListFilterItem<TFilters> =
  | InlineFilterItem<TFilters>
  | ChipFilterItem<TFilters>;
