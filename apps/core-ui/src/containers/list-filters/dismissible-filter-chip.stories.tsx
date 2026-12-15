import type { Meta, StoryObj } from '@storybook/react';
import { fn } from 'storybook/test';
import { DismissibleFilterChip } from './dismissible-filter-chip.jsx';

const meta = {
  title: 'Host/Filters/DismissibleFilterChip',
  component: DismissibleFilterChip,
  parameters: { layout: 'centered' },
  args: { label: 'env=ci', onClear: fn() },
} satisfies Meta<typeof DismissibleFilterChip>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};
