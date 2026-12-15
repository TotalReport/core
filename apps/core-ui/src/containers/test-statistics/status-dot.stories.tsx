import type { Meta, StoryObj } from '@storybook/react';
import { DEFAULT_TEST_STATUSES } from '@total-report/core-schema/constants';
import { StatusDot } from './status-dot.jsx';

const meta = {
  title: 'Host/Statistics/StatusDot',
  component: StatusDot,
  parameters: { layout: 'centered' },
  args: { size: 'w-4 h-4' },
} satisfies Meta<typeof StatusDot>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Colored: Story = {
  args: { color: DEFAULT_TEST_STATUSES.PASSED.color, title: 'Passed' },
};

export const Undefined: Story = {
  args: { color: null, title: 'Not set' },
};
