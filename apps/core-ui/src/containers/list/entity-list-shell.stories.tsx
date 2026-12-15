import type { Meta, StoryObj } from '@storybook/react';
import { fn } from 'storybook/test';
import { withSize } from '@/storybook/decorators/index.js';
import { EntityListShell } from './entity-list-shell.jsx';

const rows = ['Checkout flow', 'Login happy path', 'Search filters'].map(
  title => (
    <div key={title} className="rounded-md border p-3 text-sm">
      {title}
    </div>
  ),
);

const meta = {
  title: 'Host/List/EntityListShell',
  component: EntityListShell,
  decorators: [
    withSize({
      width: 400,
      height: 500,
      className: 'flex flex-col rounded-md border',
    }),
  ],
  args: {
    isPending: false,
    isError: false,
    onRetry: fn(),
    isEmpty: false,
    emptyTitle: 'No items found',
    children: rows,
  },
} satisfies Meta<typeof EntityListShell>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Pending: Story = {
  args: { isPending: true },
};

export const ErrorState: Story = {
  args: { isError: true },
};

export const Empty: Story = {
  args: { isEmpty: true, children: null },
};

export const WithItems: Story = {};

export const WithPagination: Story = {
  args: {
    pagination: {
      page: 2,
      pageSize: 10,
      totalItems: 42,
      setPage: fn(),
      setPageSize: fn(),
    },
  },
};
