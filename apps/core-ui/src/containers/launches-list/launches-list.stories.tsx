import type { Meta, StoryObj } from '@storybook/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { DEFAULT_TEST_STATUSES } from '@total-report/core-schema/constants';
import { toStatusResponse } from '@/storybook/converters/status-response.js';
import {
  ApiMock,
  type FindLaunchesResponse,
} from '@/storybook/mocks/api-mock.js';
import LaunchesList from './launches-list.jsx';

const apiMock = new ApiMock();

const queryClient = new QueryClient({
  defaultOptions: { queries: { retry: false, staleTime: 0 } },
});

const meta: Meta<typeof LaunchesList> = {
  title: 'Containers/Launches/LaunchesList',
  component: LaunchesList,
  decorators: [
    Story => {
      queryClient.clear();
      return (
        <QueryClientProvider client={queryClient}>
          <div style={{ width: 400, height: 600 }}>
            <Story />
          </div>
        </QueryClientProvider>
      );
    },
  ],
};

export default meta;
type Story = StoryObj<typeof LaunchesList>;

const sampleLaunches: FindLaunchesResponse = {
  pagination: { total: 3, limit: 10, offset: 0 },
  items: [
    {
      id: '018f0000-0000-7000-8000-000000000001',
      title: 'Launch A',
      startedTimestamp: new Date().toISOString(),
      attributes: [],
    },
    {
      id: '018f0000-0000-7000-8000-000000000002',
      title: 'Launch B',
      startedTimestamp: new Date().toISOString(),
      attributes: [],
    },
    {
      id: '018f0000-0000-7000-8000-000000000003',
      title: 'Launch C',
      startedTimestamp: new Date().toISOString(),
      attributes: [],
    },
  ],
};

export const Success: Story = {
  args: {
    pagination: {
      page: 1,
      pageSize: 10,
      setPage: () => {},
      setPageSize: () => {},
    },
    selection: { selectedId: undefined, onSelect: () => {} },
    filters: { 'title~cnt': undefined },
  },
  parameters: {
    msw: {
      handlers: [
        apiMock.findLaunches({ limit: 10, offset: 0 }, sampleLaunches),
        // per-launch status counts
        apiMock.findTestEntitiesCountsByStatuses(
          { distinct: true, launchId: '018f0000-0000-7000-8000-000000000001' },
          [
            {
              entityType: 'test',
              statusGroupId: DEFAULT_TEST_STATUSES.PASSED.groupId,
              statusId: DEFAULT_TEST_STATUSES.PASSED.id,
              count: 5,
            },
            {
              entityType: 'test',
              statusGroupId: DEFAULT_TEST_STATUSES.FAILED.groupId,
              statusId: DEFAULT_TEST_STATUSES.FAILED.id,
              count: 2,
            },
          ],
        ),
        apiMock.findTestEntitiesCountsByStatuses(
          { distinct: true, launchId: '018f0000-0000-7000-8000-000000000002' },
          [
            {
              entityType: 'test',
              statusGroupId: DEFAULT_TEST_STATUSES.FAILED.groupId,
              statusId: DEFAULT_TEST_STATUSES.FAILED.id,
              count: 3,
            },
          ],
        ),
        apiMock.findTestEntitiesCountsByStatuses(
          { distinct: true, launchId: '018f0000-0000-7000-8000-000000000003' },
          [],
        ),
        // status detail responses
        apiMock.readTestStatus(
          DEFAULT_TEST_STATUSES.PASSED.id,
          toStatusResponse(DEFAULT_TEST_STATUSES.PASSED),
        ),
        apiMock.readTestStatus(
          DEFAULT_TEST_STATUSES.FAILED.id,
          toStatusResponse(DEFAULT_TEST_STATUSES.FAILED),
        ),
      ],
    },
  },
};

export const Empty: Story = {
  args: {
    pagination: {
      page: 1,
      pageSize: 10,
      setPage: () => {},
      setPageSize: () => {},
    },
    selection: { selectedId: undefined, onSelect: () => {} },
    filters: { 'title~cnt': undefined },
  },
  parameters: {
    msw: {
      handlers: [
        apiMock.findLaunches(
          { limit: 10, offset: 0 },
          { pagination: { total: 0, limit: 10, offset: 0 }, items: [] },
        ),
      ],
    },
  },
};

export const Loading: Story = {
  args: {
    pagination: {
      page: 1,
      pageSize: 10,
      setPage: () => {},
      setPageSize: () => {},
    },
    selection: { selectedId: undefined, onSelect: () => {} },
    filters: { 'title~cnt': undefined },
  },
  parameters: {
    msw: {
      handlers: [apiMock.findLaunchesInfinite({ limit: 10, offset: 0 })],
    },
  },
};

export const ErrorState: Story = {
  args: {
    pagination: {
      page: 1,
      pageSize: 10,
      setPage: () => {},
      setPageSize: () => {},
    },
    selection: { selectedId: undefined, onSelect: () => {} },
    filters: { 'title~cnt': undefined },
  },
  parameters: {
    msw: {
      handlers: [
        apiMock.findLaunchesCustom({ limit: 10, offset: 0 }, 500, {
          error: 'Internal server error',
        }),
      ],
    },
  },
};
