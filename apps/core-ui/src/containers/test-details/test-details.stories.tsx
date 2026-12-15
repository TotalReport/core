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
  type ReadTestResponseData,
} from '@/storybook/mocks/api-mock.js';
import { TestDetails } from './test-details.jsx';

const apiMock = new ApiMock();

const queryClient = new QueryClient({
  defaultOptions: { queries: { retry: false, staleTime: 0 } },
});

const meta: Meta<typeof TestDetails> = {
  title: 'Containers/TestDetails/Detail',
  component: TestDetails,
  decorators: [
    Story => {
      queryClient.clear();
      return (
        <QueryClientProvider client={queryClient}>
          <div style={{ width: 680 }}>
            <Story />
          </div>
        </QueryClientProvider>
      );
    },
  ],
  parameters: {
    layout: 'padded',
  },
};

export default meta;
type Story = StoryObj<typeof TestDetails>;

const testEntity: ReadTestResponseData = {
  id: '018f0000-0000-7000-8000-00000000000a',
  entityType: 'test',
  title: 'Example test',
  statusId: DEFAULT_TEST_STATUSES.PASSED.id,
  startedTimestamp: new Date(Date.now() - 1000 * 60 * 55).toISOString(),
  finishedTimestamp: new Date(Date.now() - 1000 * 60 * 50).toISOString(),
  correlationId: '1a5b1bb0-6e35-43f4-8328-cd4188552949',
  argumentsHash: '83d4ecc7-44f3-49bb-89df-875b1e5193c2',
  launchId: '018f0000-0000-7000-8000-000000000001',
  externalArgumentsHash: '3b839ba7-f454-483c-ad98-7ac1570cbdaa',
  arguments: [{ name: 'arg1', type: 'string', value: 'value1' }],
  externalArguments: [
    { name: 'version', type: 'string', value: '3.2.0-SNAPSHOT' },
  ],
  attributes: [{ key: 'owner', value: 'qa' }, { value: 'smoke' }],
  businessPath: 'Checkout/Cart',
};

const testSteps = [
  {
    id: '018f0000-0000-7000-8000-000000000065',
    testId: '018f0000-0000-7000-8000-00000000000a',
    title: 'Step 1',
    isSuccessful: true,
    thread: 'main',
    process: '1',
    startedTimestamp: new Date().toISOString(),
    finishedTimestamp: new Date().toISOString(),
    // contract types expect string | undefined for errorMessage
    errorMessage: undefined,
  },
  {
    id: '018f0000-0000-7000-8000-000000000066',
    testId: '018f0000-0000-7000-8000-00000000000a',
    title: 'Step 2',
    isSuccessful: false,
    thread: 'worker-1',
    process: '2',
    startedTimestamp: new Date().toISOString(),
    finishedTimestamp: new Date().toISOString(),
    errorMessage: 'Something went wrong',
  },
];

export const Success: Story = {
  args: { entityId: '018f0000-0000-7000-8000-00000000000a' },
  parameters: {
    msw: {
      handlers: [
        apiMock.readTestStatus(
          DEFAULT_TEST_STATUSES.PASSED.id,
          toStatusResponse(DEFAULT_TEST_STATUSES.PASSED),
        ),
        apiMock.readTestStatusGroup(
          TEST_STATUS_GROUPS.PASSED_GROUP.id,
          toStatusGroupResponse(TEST_STATUS_GROUPS.PASSED_GROUP),
        ),
        apiMock.readTest('018f0000-0000-7000-8000-00000000000a', testEntity),
        apiMock.findTestSteps(
          '018f0000-0000-7000-8000-00000000000a',
          testSteps,
        ),
      ],
    },
    docs: {
      description: {
        story: 'Displays test details when the API returns the test entity.',
      },
    },
  },
};

export const Loading: Story = {
  args: { entityId: '018f0000-0000-7000-8000-00000000000a' },
  parameters: {
    msw: {
      handlers: [
        apiMock.readTestInfinite('018f0000-0000-7000-8000-00000000000a'),
        apiMock.findTestStepsInfinite('018f0000-0000-7000-8000-00000000000a'),
      ],
    },
    docs: {
      description: { story: 'Shows skeleton while test is being fetched.' },
    },
  },
};

export const ErrorState: Story = {
  args: { entityId: '018f0000-0000-7000-8000-00000000000a' },
  parameters: {
    msw: {
      handlers: [
        apiMock.readTestCustom('018f0000-0000-7000-8000-00000000000a', 500, {
          error: 'server error',
        }),
        apiMock.findTestStepsCustom(
          '018f0000-0000-7000-8000-00000000000a',
          500,
          { error: 'server error' },
        ),
      ],
    },
    docs: { description: { story: 'Error state when test cannot be loaded.' } },
  },
};
