import type { Meta, StoryObj } from '@storybook/react';
import {
  withQueryClient,
  withRouter,
  withSize,
} from '@/storybook/decorators/index.js';
import { FIXTURE_IDS } from '@/storybook/fixtures/ids.js';
import {
  testDetailErrorHandlers,
  testDetailLoadingHandlers,
  testDetailSuccessHandlers,
} from '@/storybook/mocks/handlers/tests.js';
import { TestDetails } from './test-details.jsx';

const meta = {
  title: 'Containers/TestDetails/Detail',
  component: TestDetails,
  decorators: [withQueryClient(), withRouter(), withSize({ width: 680 })],
  parameters: { layout: 'padded' },
  args: { entityId: FIXTURE_IDS.testDetail },
} satisfies Meta<typeof TestDetails>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Success: Story = {
  parameters: {
    msw: { handlers: testDetailSuccessHandlers() },
    docs: {
      description: {
        story: 'Displays test details when the API returns the test entity.',
      },
    },
  },
};

export const Loading: Story = {
  parameters: {
    msw: { handlers: testDetailLoadingHandlers() },
    docs: {
      description: { story: 'Shows skeleton while test is being fetched.' },
    },
  },
};

export const ErrorState: Story = {
  parameters: {
    msw: { handlers: testDetailErrorHandlers() },
    docs: { description: { story: 'Error state when test cannot be loaded.' } },
  },
};
