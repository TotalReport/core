import type { Meta, StoryObj } from '@storybook/react';
import { DEFAULT_TEST_STATUSES } from '@total-report/core-schema/constants';
import { withQueryClient } from '@/storybook/decorators/index.js';
import { statusHandlers } from '@/storybook/fixtures/statuses.js';
import { apiMock } from '@/storybook/mocks/api-mock.js';
import StatusSummary from './status-summary.jsx';

const meta = {
  title: 'Containers/Launches/StatusSummary',
  component: StatusSummary,
  parameters: {
    layout: 'centered',
    docs: {
      description: {
        component: 'Displays status dot and title for a given status ID.',
      },
    },
  },
  decorators: [withQueryClient()],
  args: {
    statusId: DEFAULT_TEST_STATUSES.PASSED.id,
    size: 'w-3 h-3',
  },
  argTypes: {
    statusId: { control: { type: 'text' }, description: 'Status ID to fetch' },
    size: {
      control: { type: 'text' },
      description: 'Tailwind size classes for the dot',
    },
    className: { control: { type: 'text' }, description: 'Additional classes' },
  },
} satisfies Meta<typeof StatusSummary>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {
  parameters: {
    msw: { handlers: statusHandlers('PASSED') },
    docs: {
      description: { story: 'Default status summary for passed status.' },
    },
  },
};

export const Loading: Story = {
  args: { statusId: 'status-loading' },
  parameters: {
    msw: { handlers: [apiMock.readTestStatusInfinite('status-loading')] },
    docs: { description: { story: 'Loading state showing skeleton.' } },
  },
};

export const ErrorState: Story = {
  args: { statusId: 'PS' },
  parameters: {
    msw: {
      handlers: [
        apiMock.readTestStatusCustom('PS', 404, { error: 'Status not found' }),
      ],
    },
    docs: {
      description: { story: 'Error state when status cannot be loaded.' },
    },
  },
};

export const NotSet: Story = {
  args: { statusId: null },
  parameters: {
    docs: {
      description: { story: 'Renders fallback when no status ID provided.' },
    },
  },
};
