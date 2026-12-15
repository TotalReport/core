import type { Meta, StoryObj } from '@storybook/react';
import { withQueryClient } from '@/storybook/decorators/index.js';
import { FIXTURE_IDS } from '@/storybook/fixtures/ids.js';
import {
  testStepsErrorHandlers,
  testStepsLoadingHandlers,
  testStepsSuccessHandlers,
} from '@/storybook/mocks/handlers/tests.js';
import { TestDetailsSteps } from './test-details-steps.jsx';

const meta = {
  title: 'Containers/TestDetails/Steps',
  component: TestDetailsSteps,
  decorators: [withQueryClient()],
  args: { testId: FIXTURE_IDS.testDetail },
} satisfies Meta<typeof TestDetailsSteps>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Success: Story = {
  parameters: { msw: { handlers: testStepsSuccessHandlers() } },
};

export const Loading: Story = {
  parameters: { msw: { handlers: testStepsLoadingHandlers() } },
};

export const ErrorState: Story = {
  parameters: { msw: { handlers: testStepsErrorHandlers() } },
};
