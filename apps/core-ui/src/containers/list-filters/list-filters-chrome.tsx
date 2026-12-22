import type { ReactNode } from 'react';
import { FilterBar, type FilterBarProps } from './filter-bar.jsx';

export type ListFiltersChromeProps<TFilters> = FilterBarProps<TFilters> & {
  title: string;
  /** Header controls beside the title (e.g. Create). */
  actions?: ReactNode;
  children: ReactNode;
};

/** List page header: title, actions, and the filter bar above the list. */
export function ListFiltersChrome<TFilters>({
  title,
  actions,
  children,
  ...filterBar
}: ListFiltersChromeProps<TFilters>) {
  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <div className="space-y-3 border-b px-4 py-3">
        <div className="flex flex-wrap items-center gap-2">
          <h1 className="min-w-0 flex-1 text-lg font-semibold tracking-tight">
            {title}
          </h1>
          {actions}
        </div>
        <FilterBar {...filterBar} />
      </div>
      <div className="flex min-h-0 flex-1 flex-col">{children}</div>
    </div>
  );
}
