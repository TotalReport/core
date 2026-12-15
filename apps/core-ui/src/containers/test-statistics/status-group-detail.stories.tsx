import type { Meta, StoryObj } from '@storybook/react';
import {
  DEFAULT_TEST_STATUSES,
  TEST_STATUS_GROUPS,
} from '@total-report/core-schema/constants';
import { withQueryClient, withRouter } from '@/storybook/decorators/index.js';
import { statusHandlers } from '@/storybook/fixtures/statuses.js';
import { apiMock } from '@/storybook/mocks/api-mock.js';
import { StatusGroupDetail } from './status-group-detail.jsx';

const meta = {
  title: 'Containers/TestsStatistics/StatusGroupDetail',
  component: StatusGroupDetail,
  parameters: { layout: 'centered' },
  decorators: [withQueryClient(), withRouter()],
  args: {
    groupId: TEST_STATUS_GROUPS.PASSED_GROUP.id,
    counts: new Map<string | null, number>([
      [DEFAULT_TEST_STATUSES.PASSED.id, 0],
    ]),
  },
} satisfies Meta<typeof StatusGroupDetail>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Success: Story = {
  args: {
    // statusId -> count; the null key demonstrates a "Not set" entry
    counts: new Map<string | null, number>([
      [DEFAULT_TEST_STATUSES.PASSED.id, 8],
      [DEFAULT_TEST_STATUSES.FAILED.id, 3],
      [null, 2],
    ]),
  },
  parameters: { msw: { handlers: statusHandlers('PASSED', 'FAILED') } },
};

export const Loading: Story = {
  parameters: {
    msw: {
      handlers: [
        apiMock.readTestStatusGroupInfinite(TEST_STATUS_GROUPS.PASSED_GROUP.id),
        apiMock.readTestStatusInfinite(DEFAULT_TEST_STATUSES.PASSED.id),
      ],
    },
  },
};

export const ErrorState: Story = {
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

export const NullGroup: Story = {
  args: { groupId: null, counts: new Map<string | null, number>([[null, 4]]) },
};
