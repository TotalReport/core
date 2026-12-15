import type { Meta, StoryObj } from '@storybook/react';
import { fn } from 'storybook/test';
import { withQueryClient, withSize } from '@/storybook/decorators/index.js';
import {
  testsListEmptyHandlers,
  testsListErrorHandlers,
  testsListLoadingHandlers,
  testsListSuccessHandlers,
} from '@/storybook/mocks/handlers/tests.js';
import TestsListBlock from './tests-list-block.jsx';

const meta = {
  title: 'Containers/Tests/TestsListBlock',
  component: TestsListBlock,
  decorators: [withQueryClient(), withSize({ width: 400, height: 600 })],
  args: {
    pagination: {
      page: 1,
      pageSize: 10,
      setPage: fn(),
      setPageSize: fn(),
    },
    selection: { selectedId: null, onSelect: fn() },
    filters: {
      uniqueness: 'none',
      'title~cnt': undefined,
      launchId: undefined,
      entityTypes: undefined,
    },
    onFiltersChange: fn(),
  },
} satisfies Meta<typeof TestsListBlock>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Success: Story = {
  parameters: { msw: { handlers: testsListSuccessHandlers() } },
};

export const Empty: Story = {
  parameters: { msw: { handlers: testsListEmptyHandlers() } },
};

export const Loading: Story = {
  parameters: { msw: { handlers: testsListLoadingHandlers() } },
};

export const ErrorState: Story = {
  parameters: { msw: { handlers: testsListErrorHandlers() } },
};
