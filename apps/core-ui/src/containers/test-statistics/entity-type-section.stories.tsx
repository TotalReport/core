import type { Meta, StoryObj } from '@storybook/react';
import {
  DEFAULT_TEST_STATUSES,
  TEST_STATUS_GROUPS,
} from '@total-report/core-schema/constants';
import {
  withQueryClient,
  withRouter,
  withSize,
} from '@/storybook/decorators/index.js';
import { statusHandlers } from '@/storybook/fixtures/statuses.js';
import { apiMock } from '@/storybook/mocks/api-mock.js';
import { EntityTypeSection } from './entity-type-section.jsx';

/** statusGroupId -> (statusId -> count) */
function makeCounts() {
  return new Map([
    [
      TEST_STATUS_GROUPS.PASSED_GROUP.id,
      new Map([
        [DEFAULT_TEST_STATUSES.PASSED.id, 8],
        [DEFAULT_TEST_STATUSES.FAILED.id, 2],
      ]),
    ],
    [
      TEST_STATUS_GROUPS.FAILED_GROUP.id,
      new Map([[DEFAULT_TEST_STATUSES.FAILED.id, 5]]),
    ],
  ]);
}

const meta = {
  title: 'Containers/TestsStatistics/EntityTypeSection',
  component: EntityTypeSection,
  decorators: [withQueryClient(), withRouter(), withSize({ width: 540 })],
  parameters: { layout: 'padded' },
  args: { entityType: 'test', counts: makeCounts() },
} satisfies Meta<typeof EntityTypeSection>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Success: Story = {
  parameters: { msw: { handlers: statusHandlers('PASSED', 'FAILED') } },
};

export const Loading: Story = {
  parameters: {
    msw: {
      handlers: [
        apiMock.readTestStatusGroupInfinite(TEST_STATUS_GROUPS.PASSED_GROUP.id),
        apiMock.readTestStatusGroupInfinite(TEST_STATUS_GROUPS.FAILED_GROUP.id),
        apiMock.readTestStatusInfinite(DEFAULT_TEST_STATUSES.PASSED.id),
        apiMock.readTestStatusInfinite(DEFAULT_TEST_STATUSES.FAILED.id),
      ],
    },
  },
};

export const ErrorState: Story = {
  parameters: {
    msw: {
      handlers: [
        apiMock.readTestStatusGroupCustom(
          TEST_STATUS_GROUPS.PASSED_GROUP.id,
          500,
          { error: 'server' },
        ),
        apiMock.readTestStatusGroupCustom(
          TEST_STATUS_GROUPS.FAILED_GROUP.id,
          500,
          { error: 'server' },
        ),
        apiMock.readTestStatusCustom(DEFAULT_TEST_STATUSES.PASSED.id, 500, {
          error: 'server',
        }),
        apiMock.readTestStatusCustom(DEFAULT_TEST_STATUSES.FAILED.id, 500, {
          error: 'server',
        }),
      ],
    },
  },
};

export const Empty: Story = {
  args: { counts: new Map() },
};
