import type { ReactNode } from "react";

export type ListFilterItem<TFilters> = {
  id: string;
  isFilterActive: (filters?: TFilters) => boolean;
  chipLabel: (filters: TFilters) => string;
  clear: (filters: TFilters) => TFilters;
  view: (filters: TFilters, openEditor: () => void) => ReactNode;
  editor: (
    filters: TFilters,
    apply: (v: TFilters) => void,
    close: () => void,
  ) => ReactNode;
};

export type ActiveFilterChip = {
  key: string;
  label: string;
  clear: () => void;
};

/** Filters that can expand attributes into per-value chips. */
export type AttrCapableFilters = {
  attr?: string[];
};
