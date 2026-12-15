import type { Meta, StoryObj } from '@storybook/react';
import { DEFAULT_TEST_STATUSES } from '@total-report/core-schema/constants';
import { withQueryClient, withRouter } from '@/storybook/decorators/index.js';
import { statusHandlers } from '@/storybook/fixtures/statuses.js';
import { apiMock } from '@/storybook/mocks/api-mock.js';
import { StatusCount } from './status-count.jsx';

const meta = {
  title: 'Containers/TestsStatistics/StatusCount',
  component: StatusCount,
  parameters: { layout: 'centered' },
  decorators: [withQueryClient(), withRouter()],
  args: { statusId: DEFAULT_TEST_STATUSES.PASSED.id, count: 12 },
} satisfies Meta<typeof StatusCount>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Success: Story = {
  parameters: { msw: { handlers: statusHandlers('PASSED') } },
};

export const NullStatus: Story = {
  args: { statusId: null, count: 5 },
  parameters: {
    docs: {
      description: {
        story:
          'A null status id means "not set" (test entity still in progress); no status request is made.',
      },
    },
  },
};

export const Loading: Story = {
  args: { statusId: 'status-loading', count: 0 },
  parameters: {
    msw: { handlers: [apiMock.readTestStatusInfinite('status-loading')] },
  },
};

export const ErrorState: Story = {
  args: { statusId: 'PS', count: 0 },
  parameters: {
    msw: {
      handlers: [apiMock.readTestStatusCustom('PS', 500, { error: 'Failed' })],
    },
  },
};
