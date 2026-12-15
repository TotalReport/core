import type { Meta, StoryObj } from '@storybook/react';
import { fn } from 'storybook/test';
import { withSize } from '@/storybook/decorators/index.js';
import { PaginationBlock } from './pagination-block.jsx';

const meta = {
  title: 'UI/PaginationBlock',
  component: PaginationBlock,
  decorators: [withSize({ width: 560, className: 'rounded-md border' })],
  parameters: { layout: 'padded' },
  args: {
    page: 1,
    pageSize: 10,
    totalItems: 95,
    setPage: fn(),
    setPageSize: fn(),
  },
} satisfies Meta<typeof PaginationBlock>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};

export const Empty: Story = {
  args: { totalItems: 0 },
};

export const MidPage: Story = {
  args: { page: 5 },
};
