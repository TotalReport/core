import type { Meta, StoryObj } from '@storybook/react';
import { DEFAULT_TEST_STATUSES } from '@total-report/core-schema/constants';
import {
  withQueryClient,
  withRouter,
  withSize,
} from '@/storybook/decorators/index.js';
import { statusHandlers } from '@/storybook/fixtures/statuses.js';
import type { FindTestEntitiesCountsByStatusesResponse } from '@total-report/core-contract/client';
import { apiMock } from '@/storybook/mocks/api-mock.js';
import { TestsStatistics } from './tests-statistics.jsx';

const meta = {
  title: 'Containers/TestsStatistics/TestsStatistics',
  component: TestsStatistics,
  decorators: [withQueryClient(), withRouter(), withSize({ width: 420 })],
  parameters: { layout: 'padded' },
} satisfies Meta<typeof TestsStatistics>;

export default meta;
type Story = StoryObj<typeof meta>;

const testEntitiesCounts: FindTestEntitiesCountsByStatusesResponse = [
  {
    entityType: 'test',
    statusGroupId: DEFAULT_TEST_STATUSES.PASSED.groupId,
    statusId: DEFAULT_TEST_STATUSES.PASSED.id,
    count: 12,
  },
  {
    entityType: 'test',
    statusGroupId: DEFAULT_TEST_STATUSES.FAILED.groupId,
    statusId: DEFAULT_TEST_STATUSES.FAILED.id,
    count: 3,
  },
  {
    entityType: 'beforeTest',
    statusGroupId: DEFAULT_TEST_STATUSES.PASSED.groupId,
    statusId: DEFAULT_TEST_STATUSES.PASSED.id,
    count: 2,
  },
  { entityType: 'afterTest', statusGroupId: null, statusId: null, count: 1 },
];

export const Success: Story = {
  parameters: {
    msw: {
      handlers: [
        apiMock.findTestEntitiesCountsByStatuses(
          { distinct: true },
          testEntitiesCounts,
        ),
        ...statusHandlers('PASSED', 'FAILED'),
      ],
    },
    docs: {
      description: {
        story: 'Displays grouped test entity statistics by status.',
      },
    },
  },
};

export const Loading: Story = {
  parameters: {
    msw: {
      handlers: [
        apiMock.findTestEntitiesCountsByStatusesInfinite({ distinct: true }),
      ],
    },
    docs: { description: { story: 'Loading state for test statistics.' } },
  },
};

export const ErrorState: Story = {
  parameters: {
    msw: {
      handlers: [
        apiMock.findTestEntitiesCountsByStatusesCustom(
          { distinct: true },
          500,
          { error: 'server error' },
        ),
      ],
    },
    docs: {
      description: { story: 'Error state when statistics cannot be loaded.' },
    },
  },
};
