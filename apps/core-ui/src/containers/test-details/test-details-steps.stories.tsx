import type { Meta, StoryObj } from '@storybook/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { ApiMock } from '@/storybook/mocks/api-mock.js';
import { TestDetailsSteps } from './test-details-steps.jsx';

const apiMock = new ApiMock();

const queryClient = new QueryClient({
  defaultOptions: {
    queries: { retry: false, staleTime: 0 },
  },
});

const meta: Meta<typeof TestDetailsSteps> = {
  title: 'Containers/TestDetails/Steps',
  component: TestDetailsSteps,
  decorators: [
    Story => {
      queryClient.clear();
      return (
        <QueryClientProvider client={queryClient}>
          <Story />
        </QueryClientProvider>
      );
    },
  ],
};

export default meta;
type Story = StoryObj<typeof TestDetailsSteps>;

const _beforeSteps = [
  {
    id: '018f0000-0000-7000-8000-000000000021',
    title: 'Prepare env',
    testId: '018f0000-0000-7000-8000-00000000000a',
    createdTimestamp: new Date(Date.now() - 1000 * 60 * 60).toISOString(),
    startedTimestamp: new Date(Date.now() - 1000 * 60 * 55).toISOString(),
    finishedTimestamp: new Date(Date.now() - 1000 * 60 * 50).toISOString(),
    isSuccessful: true,
    errorMessage: undefined,
    thread: 'main',
    process: 'setup',
  },
  {
    id: '018f0000-0000-7000-8000-000000000024',
    title: 'Prepare network',
    testId: '018f0000-0000-7000-8000-00000000000a',
    createdTimestamp: new Date(Date.now() - 1000 * 60 * 45).toISOString(),
    startedTimestamp: new Date(Date.now() - 1000 * 60 * 44).toISOString(),
    finishedTimestamp: new Date(Date.now() - 1000 * 60 * 42).toISOString(),
    isSuccessful: false,
    errorMessage: 'timeout',
    thread: 'net-thread',
    process: 'network',
  },
];

const testSteps = [
  {
    id: '018f0000-0000-7000-8000-000000000022',
    title: 'Execute test',
    testId: '018f0000-0000-7000-8000-00000000000a',
    createdTimestamp: new Date(Date.now() - 1000 * 60 * 40).toISOString(),
    startedTimestamp: new Date(Date.now() - 1000 * 60 * 39).toISOString(),
    finishedTimestamp: new Date(Date.now() - 1000 * 60 * 35).toISOString(),
    isSuccessful: true,
    errorMessage: undefined,
    thread: 'worker-1',
    process: 'test-runner',
  },
  {
    id: '018f0000-0000-7000-8000-000000000025',
    title: 'Validate outputs',
    testId: '018f0000-0000-7000-8000-00000000000a',
    createdTimestamp: new Date(Date.now() - 1000 * 60 * 34).toISOString(),
    startedTimestamp: new Date(Date.now() - 1000 * 60 * 33).toISOString(),
    finishedTimestamp: new Date(Date.now() - 1000 * 60 * 32).toISOString(),
    isSuccessful: true,
    errorMessage: undefined,
    thread: 'validator',
    process: 'assertions',
  },
  {
    id: '018f0000-0000-7000-8000-000000000026',
    title: 'Collect logs',
    testId: '018f0000-0000-7000-8000-00000000000a',
    createdTimestamp: new Date(Date.now() - 1000 * 60 * 31).toISOString(),
    startedTimestamp: new Date(Date.now() - 1000 * 60 * 30).toISOString(),
    finishedTimestamp: undefined,
    isSuccessful: false,
    errorMessage: 'disk full',
    thread: 'io',
    process: 'log-collector',
  },
];

const _afterSteps = [
  {
    id: '018f0000-0000-7000-8000-000000000023',
    title: 'Cleanup',
    testId: '018f0000-0000-7000-8000-00000000000a',
    createdTimestamp: new Date(Date.now() - 1000 * 60 * 20).toISOString(),
    startedTimestamp: new Date(Date.now() - 1000 * 60 * 19).toISOString(),
    finishedTimestamp: new Date(Date.now() - 1000 * 60 * 18).toISOString(),
    isSuccessful: true,
    errorMessage: undefined,
    thread: 'cleanup-thread',
    process: 'teardown',
  },
];

export const Success: Story = {
  args: { testId: '018f0000-0000-7000-8000-00000000000a' },
  parameters: {
    msw: {
      handlers: [
        apiMock.findTestSteps(
          '018f0000-0000-7000-8000-00000000000a',
          testSteps,
        ),
      ],
    },
  },
};

export const Loading: Story = {
  args: { testId: '018f0000-0000-7000-8000-00000000000a' },
  parameters: {
    msw: {
      handlers: [
        apiMock.findTestStepsInfinite('018f0000-0000-7000-8000-00000000000a'),
      ],
    },
  },
};

export const ErrorState: Story = {
  args: { testId: '018f0000-0000-7000-8000-00000000000a' },
  parameters: {
    msw: {
      handlers: [
        apiMock.findTestStepsCustom(
          '018f0000-0000-7000-8000-00000000000a',
          500,
          { error: 'boom' },
        ),
      ],
    },
  },
};
