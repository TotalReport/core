import { listFilterItems } from '@/containers/list-filters/filter-items.jsx';
import type { ListFilterItem } from '@/containers/list-filters/list-filter-types.js';
import { ListFiltersChrome } from '@/containers/list-filters/list-filters-chrome.jsx';
import { appendAttrFilter } from '@/lib/attr.js';
import type { LaunchesUrlFilters } from '@/types/launches-url-params.js';
import LaunchesList from './launches-list.jsx';

const items = listFilterItems<LaunchesUrlFilters>();

const LAUNCH_FILTERS: ListFilterItem<LaunchesUrlFilters>[] = [
  items.search({ field: 'name~cnt', placeholder: 'Search by launch name…' }),
  items.attributes({ field: 'attr', entity: 'launch' }),
  items.savedFilter({ field: 'savedFilterId', type: 'launches' }),
];

export const LaunchesListBlock: React.FC<LaunchesListBlockProps> = ({
  pagination: { page, pageSize, setPage, setPageSize },
  selection: { selectedId: selectedLaunchId, onSelect: onLaunchClick },
  filters,
  onFiltersChange,
}) => {
  return (
    <ListFiltersChrome
      title="Launches"
      filters={filters}
      filterItems={LAUNCH_FILTERS}
      onFiltersChange={next => onFiltersChange(next)}
    >
      <LaunchesList
        pagination={{ page, pageSize, setPage, setPageSize }}
        filters={filters}
        selection={{
          selectedId: selectedLaunchId ?? undefined,
          onSelect: onLaunchClick,
        }}
        onAttributeClick={attribute =>
          onFiltersChange({
            ...filters,
            attr: appendAttrFilter(filters.attr, attribute),
          })
        }
      />
    </ListFiltersChrome>
  );
};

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
