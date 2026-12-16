import type { Meta, StoryObj } from '@storybook/react';
import { withQueryClient, withSize } from '@/storybook/decorators/index.js';
import { FIXTURE_IDS } from '@/storybook/fixtures/ids.js';
import {
  emptyTestArtifacts,
  sampleTestArtifacts,
} from '@/storybook/fixtures/tests.js';
import { apiMock } from '@/storybook/mocks/api-mock.js';
import { TestDetailsArtifacts } from './test-details-artifacts.jsx';

const meta = {
  title: 'Containers/TestDetails/Artifacts',
  component: TestDetailsArtifacts,
  decorators: [withQueryClient(), withSize({ width: 480 })],
  parameters: { layout: 'padded' },
  args: { testId: FIXTURE_IDS.testDetail },
} satisfies Meta<typeof TestDetailsArtifacts>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Success: Story = {
  parameters: {
    msw: {
      handlers: [
        apiMock.findTestArtifacts(FIXTURE_IDS.testDetail, sampleTestArtifacts),
      ],
    },
  },
};

export const Empty: Story = {
  parameters: {
    msw: {
      handlers: [
        apiMock.findTestArtifacts(FIXTURE_IDS.testDetail, emptyTestArtifacts),
      ],
    },
  },
};

export const Loading: Story = {
  parameters: {
    msw: {
      handlers: [apiMock.findTestArtifactsInfinite(FIXTURE_IDS.testDetail)],
    },
  },
};

export const ErrorState: Story = {
  parameters: {
    msw: {
      handlers: [
        apiMock.findTestArtifactsCustom(FIXTURE_IDS.testDetail, 500, {
          error: 'Internal server error',
        }),
      ],
    },
  },
};
