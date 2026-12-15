import type { Meta, StoryObj } from '@storybook/react';
import { fn } from 'storybook/test';
import { withSize } from '@/storybook/decorators/index.js';
import { FilterSummaryCard } from './filter-summary-card.jsx';

const meta = {
  title: 'Host/Filters/FilterSummaryCard',
  component: FilterSummaryCard,
  decorators: [withSize({ width: 320 })],
  args: {
    label: 'Title',
    placeholder: 'Filter by title',
    onClick: fn(),
  },
} satisfies Meta<typeof FilterSummaryCard>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Empty: Story = {};

export const Filled: Story = {
  args: { value: 'checkout' },
};
