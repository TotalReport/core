import type { Meta, StoryObj } from '@storybook/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import {
  DEFAULT_TEST_STATUSES,
  TEST_STATUS_GROUPS,
} from '@total-report/core-schema/constants';
import {
  toStatusGroupResponse,
  toStatusResponse,
} from '@/storybook/converters/status-response.js';
import {
  ApiMock,
  type TestEntitiesCountsByStatusesResponse,
} from '@/storybook/mocks/api-mock.js';
import LaunchDetails from './launch-details.jsx';

const apiMock = new ApiMock();

const queryClient = new QueryClient({
  defaultOptions: { queries: { retry: false, staleTime: 0 } },
});

const meta: Meta<typeof LaunchDetails> = {
  title: 'Containers/Launches/LaunchDetails',
  component: LaunchDetails,
  decorators: [
    Story => {
      queryClient.clear();
      return (
        <QueryClientProvider client={queryClient}>
          <div style={{ width: 800, height: 600 }}>
            <Story />
          </div>
        </QueryClientProvider>
      );
    },
  ],
};

export default meta;
type Story = StoryObj<typeof LaunchDetails>;

const exampleLaunch = {
  id: '018f0000-0000-7000-8000-00000000007b',
  title: 'Example Launch',
  createdTimestamp: new Date().toISOString(),
  startedTimestamp: new Date(Date.now() - 1000 * 60 * 30).toISOString(),
  finishedTimestamp: new Date().toISOString(),
  arguments: '--env=ci --verbose',
  attributes: [{ key: 'env', value: 'ci' }, { value: 'nightly' }],
};

// Sample statistics data for the launch — matches the shape expected by the
// TestsStatistics container and the API contract `findTestEntitiesCountsByStatuses`.
const launchTestEntitiesCounts: TestEntitiesCountsByStatusesResponse = [
  {
    entityType: 'test',
    statusGroupId: DEFAULT_TEST_STATUSES.PASSED.groupId,
    statusId: DEFAULT_TEST_STATUSES.PASSED.id,
    count: 8,
  },
  {
    entityType: 'test',
    statusGroupId: DEFAULT_TEST_STATUSES.FAILED.groupId,
    statusId: DEFAULT_TEST_STATUSES.FAILED.id,
    count: 2,
  },
  {
    entityType: 'beforeTest',
    statusGroupId: DEFAULT_TEST_STATUSES.PASSED.groupId,
    statusId: DEFAULT_TEST_STATUSES.PASSED.id,
    count: 1,
  },
  { entityType: 'afterTest', statusGroupId: null, statusId: null, count: 0 },
];

export const Success: Story = {
  args: { launchId: '018f0000-0000-7000-8000-00000000007b' },
  parameters: {
    msw: {
      handlers: [
        apiMock.readLaunch(
          '018f0000-0000-7000-8000-00000000007b',
          exampleLaunch,
        ),
        apiMock.findTestEntitiesCountsByStatuses(
          { distinct: true, launchId: '018f0000-0000-7000-8000-00000000007b' },
          launchTestEntitiesCounts,
        ),
        // Status reads for statuses referenced in the counts
        apiMock.readTestStatus(
          DEFAULT_TEST_STATUSES.PASSED.id,
          toStatusResponse(DEFAULT_TEST_STATUSES.PASSED),
        ),
        apiMock.readTestStatus(
          DEFAULT_TEST_STATUSES.FAILED.id,
          toStatusResponse(DEFAULT_TEST_STATUSES.FAILED),
        ),
        // Status group reads
        apiMock.readTestStatusGroup(
          TEST_STATUS_GROUPS.PASSED_GROUP.id,
          toStatusGroupResponse(TEST_STATUS_GROUPS.PASSED_GROUP),
        ),
        apiMock.readTestStatusGroup(
          TEST_STATUS_GROUPS.FAILED_GROUP.id,
          toStatusGroupResponse(TEST_STATUS_GROUPS.FAILED_GROUP),
        ),
      ],
    },
  },
};

export const Loading: Story = {
  args: { launchId: '018f0000-0000-7000-8000-00000000007b' },
  parameters: {
    msw: {
      handlers: [
        apiMock.readLaunchInfinite('018f0000-0000-7000-8000-00000000007b'),
      ],
    },
  },
};

export const ErrorState: Story = {
  args: { launchId: '018f0000-0000-7000-8000-00000000007b' },
  parameters: {
    msw: {
      handlers: [
        apiMock.readLaunchCustom('018f0000-0000-7000-8000-00000000007b', 500, {
          error: 'boom',
        }),
      ],
    },
  },
};
