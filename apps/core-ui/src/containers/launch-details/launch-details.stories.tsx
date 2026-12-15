import type { Meta, StoryObj } from '@storybook/react';
import {
  withQueryClient,
  withRouter,
  withSize,
} from '@/storybook/decorators/index.js';
import { FIXTURE_IDS } from '@/storybook/fixtures/ids.js';
import {
  launchDetailErrorHandlers,
  launchDetailLoadingHandlers,
  launchDetailSuccessHandlers,
} from '@/storybook/mocks/handlers/launches.js';
import LaunchDetails from './launch-details.jsx';

const meta = {
  title: 'Containers/Launches/LaunchDetails',
  component: LaunchDetails,
  decorators: [
    withQueryClient(),
    withRouter(),
    withSize({ width: 800, height: 600 }),
  ],
  args: { launchId: FIXTURE_IDS.launchA },
} satisfies Meta<typeof LaunchDetails>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Success: Story = {
  parameters: { msw: { handlers: launchDetailSuccessHandlers() } },
};

export const Loading: Story = {
  parameters: { msw: { handlers: launchDetailLoadingHandlers() } },
};

export const ErrorState: Story = {
  parameters: { msw: { handlers: launchDetailErrorHandlers() } },
};
