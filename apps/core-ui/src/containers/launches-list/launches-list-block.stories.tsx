import type { Meta, StoryObj } from '@storybook/react';
import { fn } from 'storybook/test';
import {
  withQueryClient,
  withRouter,
  withSize,
} from '@/storybook/decorators/index.js';
import {
  launchesListEmptyHandlers,
  launchesListErrorHandlers,
  launchesListLoadingHandlers,
  launchesListSuccessHandlers,
} from '@/storybook/mocks/handlers/launches.js';
import { LaunchesListBlock } from './launches-list-block.jsx';

const meta = {
  title: 'Containers/Launches/LaunchesListBlock',
  component: LaunchesListBlock,
  decorators: [
    withQueryClient(),
    withRouter(),
    withSize({ width: 400, height: 600 }),
  ],
  args: {
    pagination: {
      page: 1,
      pageSize: 10,
      setPage: fn(),
      setPageSize: fn(),
    },
    selection: { selectedId: null, onSelect: fn() },
    filters: { 'title~cnt': undefined },
    onFiltersChange: fn(),
  },
} satisfies Meta<typeof LaunchesListBlock>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Success: Story = {
  parameters: { msw: { handlers: launchesListSuccessHandlers() } },
};

export const Empty: Story = {
  args: { filters: { 'title~cnt': 'no-match' } },
  parameters: { msw: { handlers: launchesListEmptyHandlers() } },
};

export const Loading: Story = {
  parameters: { msw: { handlers: launchesListLoadingHandlers() } },
};

export const ErrorState: Story = {
  parameters: { msw: { handlers: launchesListErrorHandlers() } },
};
