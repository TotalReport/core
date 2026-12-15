import {
  AttributesFilterEditor,
  TitleContainsFilterEditor,
} from "@/containers/list-filters/common-filter-editors.jsx";
import { FilterSummaryCard } from "@/containers/list-filters/filter-summary-card.jsx";
import { ListFiltersChrome } from "@/containers/list-filters/list-filters-chrome.jsx";
import type { ListFilterItem } from "@/containers/list-filters/list-filter-types.js";
import { appendAttrFilter } from "@/lib/attr.js";
import { LaunchesUrlFilters } from "@/types/launches-url-params.js";
import LaunchesList from "./launches-list.jsx";

const LAUNCH_FILTERS: ListFilterItem<LaunchesUrlFilters>[] = [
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
      <AttributesFilterEditor
        value={value}
        apply={apply}
        close={close}
        placeholder={"env=prod\nnightly"}
      />
    ),
  },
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
      sheetDescription="Narrow the launches list by title or attributes."
      filters={filters}
      filterItems={LAUNCH_FILTERS}
      onFiltersChange={(next) => onFiltersChange(next)}
    >
      <LaunchesList
        pagination={{ page, pageSize, setPage, setPageSize }}
        filters={filters}
        selection={{
          selectedId: selectedLaunchId ?? undefined,
          onSelect: onLaunchClick,
        }}
        onAttributeClick={(attribute) =>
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
