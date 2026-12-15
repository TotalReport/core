import type { Meta, StoryObj } from '@storybook/react';
import {
  DEFAULT_TEST_STATUSES,
  TEST_STATUS_GROUPS,
} from '@total-report/core-schema/constants';
import { toStatusResponse } from '@/storybook/converters/status-response.js';
import { withQueryClient } from '@/storybook/decorators/index.js';
import { statusPairHandlers } from '@/storybook/fixtures/statuses.js';
import { apiMock } from '@/storybook/mocks/api-mock.js';
import { StatusPill } from './test-status-pill.jsx';

const meta = {
  title: 'Containers/Status/StatusPill',
  component: StatusPill,
  parameters: {
    layout: 'centered',
    docs: {
      description: {
        component:
          'Displays a color-coded status pill with two segments representing status group and status.',
      },
    },
  },
  decorators: [withQueryClient()],
  args: { statusId: DEFAULT_TEST_STATUSES.PASSED.id, size: 'md' },
  argTypes: {
    statusId: {
      control: { type: 'text' },
      description: 'The ID of the status to display',
    },
    size: {
      control: { type: 'select' },
      options: ['sm', 'md'],
      description: 'Size of the status pill',
    },
    className: {
      control: { type: 'text' },
      description: 'Additional CSS classes',
    },
  },
} satisfies Meta<typeof StatusPill>;

export default meta;
type Story = StoryObj<typeof meta>;

/**
 * Status pill with success status
 */
export const Success: Story = {
  args: { size: 'sm' },
  parameters: {
    msw: { handlers: statusPairHandlers(DEFAULT_TEST_STATUSES.PASSED) },
    docs: {
      description: {
        story:
          'Small success status pill with green colors indicating passed test.',
      },
    },
  },
};

/**
 * Status pill in loading state with skeleton
 */
export const Loading: Story = {
  args: { statusId: 'status-loading' },
  parameters: {
    msw: {
      handlers: [
        apiMock.readTestStatusInfinite('status-loading'),
        apiMock.readTestStatusGroupInfinite('group-loading'),
      ],
    },
    docs: {
      description: {
        story:
          'Loading state showing skeleton placeholder while status data is being fetched.',
      },
    },
  },
};

/**
 * Status pill with error state
 */
export const StatusError: Story = {
  args: { statusId: 'PS' },
  parameters: {
    msw: {
      handlers: [
        apiMock.readTestStatusCustom('PS', 404, { error: 'Status not found' }),
      ],
    },
    docs: {
      description: {
        story:
          'Error state when status data cannot be loaded. Shows "Err." with a retry button (↻).',
      },
    },
  },
};

export const StatusGroupError: Story = {
  parameters: {
    msw: {
      handlers: [
        apiMock.readTestStatus(
          DEFAULT_TEST_STATUSES.PASSED.id,
          toStatusResponse(DEFAULT_TEST_STATUSES.PASSED),
        ),
        apiMock.readTestStatusGroupCustom(
          TEST_STATUS_GROUPS.PASSED_GROUP.id,
          404,
          { error: 'Status group not found' },
        ),
      ],
    },
    docs: {
      description: {
        story:
          'Error state when the status loads but its status group cannot be loaded. Shows "Err." with a retry button (↻).',
      },
    },
  },
};

/**
 * Status pill with undefined status ID
 */
export const UndefinedStatus: Story = {
  args: { statusId: undefined },
  parameters: {
    docs: {
      description: {
        story: 'Shows undefined status pill with no status ID provided.',
      },
    },
  },
};

/**
 * All sizes comparison
 */
export const AllSizes: Story = {
  parameters: {
    msw: { handlers: statusPairHandlers(DEFAULT_TEST_STATUSES.PASSED) },
    docs: {
      description: {
        story: 'Comparison of all available sizes side by side.',
      },
    },
  },
  render: args => (
    <div className="flex items-center gap-4">
      <div className="flex flex-col items-center gap-2">
        <StatusPill {...args} size="sm" />
        <span className="text-xs text-muted-foreground">Small</span>
      </div>
      <div className="flex flex-col items-center gap-2">
        <StatusPill {...args} size="md" />
        <span className="text-xs text-muted-foreground">Medium</span>
      </div>
    </div>
  ),
};
