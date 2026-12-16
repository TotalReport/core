import type { Meta, StoryObj } from '@storybook/react';
import type { FindBehaviorsResponse } from '@total-report/core-contract/client';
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
import { BehaviorsTree } from './behaviors-tree.jsx';

const sampleTree: FindBehaviorsResponse = {
  behaviorPrefix: '',
  nodes: [
    {
      type: 'branch',
      name: 'Checkout',
      behavior: 'Checkout',
      statusCounts: {
        [DEFAULT_TEST_STATUSES.PASSED.id]: 3,
        [DEFAULT_TEST_STATUSES.FAILED.id]: 1,
      },
      hasChildren: false,
    },
    {
      type: 'test',
      name: 'adds item to cart',
      behavior: '',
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
  title: 'Containers/Behaviors/BehaviorsTree',
  component: BehaviorsTree,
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
      'name~cnt': undefined,
      launchId: undefined,
      entityTypes: undefined,
      attr: undefined,
    },
    onFiltersChange: fn(),
  },
} satisfies Meta<typeof BehaviorsTree>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Success: Story = {
  parameters: {
    msw: {
      handlers: [
        apiMock.findBehaviors(sampleTree),
        ...statusHandlers('PASSED', 'FAILED'),
      ],
    },
  },
};

export const Empty: Story = {
  parameters: {
    msw: {
      handlers: [
        apiMock.findBehaviors({ behaviorPrefix: '', nodes: [] }),
      ],
    },
  },
};

export const Loading: Story = {
  parameters: {
    msw: { handlers: [apiMock.findBehaviorsInfinite()] },
  },
};

export const ErrorState: Story = {
  parameters: {
    msw: {
      handlers: [
        apiMock.findBehaviorsCustom(500, { error: 'Internal server error' }),
      ],
    },
  },
};
