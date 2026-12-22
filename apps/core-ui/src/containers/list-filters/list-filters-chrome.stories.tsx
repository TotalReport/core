import type { Meta, StoryObj } from '@storybook/react';
import { useState } from 'react';
import { fn } from 'storybook/test';
import { Button } from '@/components/ui/button.js';
import { withSize } from '@/storybook/decorators/index.js';
import { listFilterItems, staticOptions } from './filter-items.jsx';
import type { ListFilterItem } from './list-filter-types.js';
import {
  ListFiltersChrome,
  type ListFiltersChromeProps,
} from './list-filters-chrome.jsx';

type DemoFilters = {
  'name~cnt'?: string;
  statusIds?: string[];
  attr?: string[];
  severity?: string;
  testCaseId?: string;
};

const items = listFilterItems<DemoFilters>({ group: 'Test' });

const demoFilterItems: ListFilterItem<DemoFilters>[] = [
  items.search({ field: 'name~cnt' }),
  items.options({
    field: 'statusIds',
    label: 'Status',
    useOptions: staticOptions([
      { id: 'PS', label: 'Passed', color: '#16a34a' },
      { id: 'FL', label: 'Failed', color: '#dc2626' },
      { id: 'PW', label: 'Passed with warning', color: '#ca8a04' },
    ]),
  }),
  items.attributes({ field: 'attr' }),
  items.select({
    field: 'severity',
    label: 'Severity',
    options: [
      { id: 'blocker', label: 'Blocker' },
      { id: 'minor', label: 'Minor' },
    ],
  }),
  items.text({ field: 'testCaseId', label: 'Correlation ID' }),
];

function StatefulChrome(props: ListFiltersChromeProps<DemoFilters>) {
  const [filters, setFilters] = useState(props.filters);
  return (
    <ListFiltersChrome
      {...props}
      filters={filters}
      onFiltersChange={next => {
        setFilters(next);
        props.onFiltersChange(next);
      }}
    />
  );
}

const meta = {
  title: 'Host/Filters/ListFiltersChrome',
  component: ListFiltersChrome<DemoFilters>,
  render: args => <StatefulChrome {...args} />,
  decorators: [
    withSize({
      width: 720,
      height: 400,
      className: 'flex flex-col rounded-md border',
    }),
  ],
  parameters: { layout: 'padded' },
  args: {
    title: 'Tests',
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

/** Name search, filter chips, and the Add filter dropdown. */
export const WithFilterChips: Story = {
  args: {
    filters: {
      'name~cnt': 'checkout',
      statusIds: ['FL'],
      attr: ['env=ci', 'smoke'],
    },
  },
};

export const WithActions: Story = {
  args: {
    title: 'Dashboards',
    actions: <Button size="sm">Create</Button>,
  },
};
