import type { Meta, StoryObj } from '@storybook/react';
import { fn } from 'storybook/test';
import { withSize } from '@/storybook/decorators/index.js';
import {
  AttributesFilterEditor,
  TitleContainsFilterEditor,
} from './common-filter-editors.jsx';
import { FilterSummaryCard } from './filter-summary-card.jsx';
import type {
  AttrCapableFilters,
  ListFilterItem,
} from './list-filter-types.js';
import { ListFiltersChrome } from './list-filters-chrome.jsx';

type DemoFilters = AttrCapableFilters & { 'title~cnt'?: string };

const demoFilterItems: ListFilterItem<DemoFilters>[] = [
  {
    id: 'title',
    isFilterActive: filters => Boolean(filters?.['title~cnt']),
    chipLabel: filters => `Title: ${filters['title~cnt']}`,
    clear: filters => ({ ...filters, 'title~cnt': undefined }),
    view: (filters, open) => (
      <FilterSummaryCard
        label="Title"
        value={filters['title~cnt']}
        placeholder="Filter by title"
        onClick={open}
      />
    ),
    editor: (filters, apply, close) => (
      <TitleContainsFilterEditor value={filters} apply={apply} close={close} />
    ),
  },
  {
    id: 'attributes',
    isFilterActive: filters => (filters?.attr?.length ?? 0) > 0,
    chipLabel: filters => `Attrs: ${filters.attr?.join(', ')}`,
    clear: filters => ({ ...filters, attr: undefined }),
    view: (filters, open) => (
      <FilterSummaryCard
        label="Attributes"
        value={filters.attr?.join(', ')}
        placeholder="Filter by key=value"
        onClick={open}
      />
    ),
    editor: (filters, apply, close) => (
      <AttributesFilterEditor value={filters} apply={apply} close={close} />
    ),
  },
];

const meta = {
  title: 'Host/Filters/ListFiltersChrome',
  component: ListFiltersChrome<DemoFilters>,
  decorators: [
    withSize({
      width: 600,
      height: 400,
      className: 'flex flex-col rounded-md border',
    }),
  ],
  parameters: { layout: 'padded' },
  args: {
    title: 'Launches',
    sheetDescription: 'Narrow the list by title or attributes.',
    filters: {},
    filterItems: demoFilterItems,
    onFiltersChange: fn(),
    children: (
      <div className="p-4 text-sm text-muted-foreground">List content</div>
    ),
  },
} satisfies Meta<typeof ListFiltersChrome<DemoFilters>>;

export default meta;
type Story = StoryObj<typeof meta>;

export const NoFilters: Story = {};

export const WithActiveChips: Story = {
  args: {
    filters: { 'title~cnt': 'checkout', attr: ['env=ci', 'smoke'] },
  },
};
