import type { Meta, StoryObj } from '@storybook/react';
import type { FindBusinessTreeResponse } from '@total-report/core-contract/client';
import { DEFAULT_TEST_STATUSES } from '@total-report/core-schema/constants';
import { fn } from 'storybook/test';
import {
  withQueryClient,
  withRouter,
  withSize,
} from '@/storybook/decorators/index.js';
import { FIXTURE_IDS } from '@/storybook/fixtures/ids.js';
import { statusHandlers } from '@/storybook/fixtures/statuses.js';
import { apiMock } from '@/storybook/mocks/api-mock.js';
import { BusinessTree } from './business-tree.jsx';

const sampleTree: FindBusinessTreeResponse = {
  businessPathPrefix: '',
  nodes: [
    {
      type: 'branch',
      name: 'Checkout',
      businessPath: 'Checkout',
      statusCounts: {
        [DEFAULT_TEST_STATUSES.PASSED.id]: 3,
        [DEFAULT_TEST_STATUSES.FAILED.id]: 1,
      },
      hasChildren: false,
    },
    {
      type: 'test',
      name: 'adds item to cart',
      businessPath: '',
      testId: FIXTURE_IDS.testA,
      launchId: FIXTURE_IDS.launchA,
      statusId: DEFAULT_TEST_STATUSES.PASSED.id,
      entityType: 'test',
      startedTimestamp: '2026-02-01T00:00:00.000Z',
      attributes: [
        { key: 'area', value: 'cart' },
        { value: 'smoke' },
        { value: 'web' },
      ],
    },
  ],
};

const meta = {
  title: 'Containers/Business/BusinessTree',
  component: BusinessTree,
  decorators: [
    withQueryClient(),
    withRouter(),
    withSize({
      width: 480,
      height: 560,
      className: 'flex flex-col rounded-md border',
    }),
  ],
  args: {
    filters: {
      uniqueness: 'params' as const,
      'title~cnt': undefined,
      launchId: undefined,
      entityTypes: undefined,
      attr: undefined,
    },
    onFiltersChange: fn(),
  },
} satisfies Meta<typeof BusinessTree>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Success: Story = {
  parameters: {
    msw: {
      handlers: [
        apiMock.findBusinessTree(sampleTree),
        ...statusHandlers('PASSED', 'FAILED'),
      ],
    },
  },
};

export const Empty: Story = {
  parameters: {
    msw: {
      handlers: [
        apiMock.findBusinessTree({ businessPathPrefix: '', nodes: [] }),
      ],
    },
  },
};

export const Loading: Story = {
  parameters: {
    msw: { handlers: [apiMock.findBusinessTreeInfinite()] },
  },
};

export const ErrorState: Story = {
  parameters: {
    msw: {
      handlers: [
        apiMock.findBusinessTreeCustom(500, { error: 'Internal server error' }),
      ],
    },
  },
};
