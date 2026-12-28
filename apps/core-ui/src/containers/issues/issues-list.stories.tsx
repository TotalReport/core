import type { Meta, StoryObj } from '@storybook/react';
import { withQueryClient, withRouter } from '@/storybook/decorators/index.js';
import { apiMock } from '@/storybook/mocks/api-mock.js';
import { IssuesList } from './issues-list.jsx';

const sample = {
  pagination: { total: 1, limit: 10, offset: 0 },
  items: [
    {
      id: 'PROJ-1',
      name: 'Checkout fails',
      url: 'https://tracker.example/browse/PROJ-1',
      severity: 'blocker' as const,
      closedTimestamp: '2024-03-01T00:00:00.000Z',
      updatedTimestamp: '2024-06-02T00:00:00.000Z',
      createdTimestamp: '2024-03-01T00:00:00.000Z',
      createdByUserId: 1,
      updatedByUserId: 1,
      reproducedCount: 2,
      reproducedWhileClosedCount: 1,
      notReproducedCount: 0,
      unknownCount: 1,
    },
  ],
};

const empty = {
  pagination: { total: 0, limit: 10, offset: 0 },
  items: [],
};

const meta = {
  title: 'Containers/Issues/List',
  component: IssuesList,
  decorators: [withRouter(), withQueryClient()],
  args: {
    filters: {},
    pagination: {
      page: 1,
      pageSize: 10,
      setPage: () => undefined,
      setPageSize: () => undefined,
    },
    onFiltersChange: () => undefined,
  },
} satisfies Meta<typeof IssuesList>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Success: Story = {
  parameters: { msw: { handlers: [apiMock.findIssues(sample)] } },
};

export const Empty: Story = {
  parameters: { msw: { handlers: [apiMock.findIssues(empty)] } },
};

export const Loading: Story = {
  parameters: { msw: { handlers: [apiMock.findIssuesInfinite()] } },
};

export const ErrorState: Story = {
  parameters: {
    msw: {
      handlers: [
        apiMock.findIssuesCustom(500, { error: 'Internal server error' }),
      ],
    },
  },
};
