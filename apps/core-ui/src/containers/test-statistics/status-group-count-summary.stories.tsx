import type { Meta, StoryObj } from '@storybook/react';
import { TEST_STATUS_GROUPS } from '@total-report/core-schema/constants';
import { withQueryClient, withRouter } from '@/storybook/decorators/index.js';
import { statusHandlers } from '@/storybook/fixtures/statuses.js';
import { apiMock } from '@/storybook/mocks/api-mock.js';
import { StatusGroupCountSummary } from './status-group-count-summary.jsx';

const meta = {
  title: 'Containers/TestsStatistics/StatusGroupCountSummary',
  component: StatusGroupCountSummary,
  parameters: { layout: 'centered' },
  decorators: [withQueryClient(), withRouter()],
  args: { groupId: TEST_STATUS_GROUPS.PASSED_GROUP.id, count: 12 },
} satisfies Meta<typeof StatusGroupCountSummary>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Success: Story = {
  parameters: { msw: { handlers: statusHandlers('PASSED') } },
};

export const NullGroup: Story = {
  args: { groupId: null, count: 5 },
};

export const Loading: Story = {
  args: { count: 3 },
  parameters: {
    msw: {
      handlers: [
        apiMock.readTestStatusGroupInfinite(TEST_STATUS_GROUPS.PASSED_GROUP.id),
      ],
    },
  },
};

export const ErrorState: Story = {
  args: { count: 0 },
  parameters: {
    msw: {
      handlers: [
        apiMock.readTestStatusGroupCustom(
          TEST_STATUS_GROUPS.PASSED_GROUP.id,
          500,
          { error: 'Failed' },
        ),
      ],
    },
  },
};
