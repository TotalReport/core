import type { Meta, StoryObj } from '@storybook/react';
import { fn } from 'storybook/test';
import { withSize } from '@/storybook/decorators/index.js';
import { DetailPageLayout } from './detail-page-layout.jsx';

const meta = {
  title: 'Host/Detail/DetailPageLayout',
  component: DetailPageLayout,
  decorators: [
    withSize({ width: 600, height: 320, className: 'rounded-md border' }),
  ],
  parameters: { layout: 'padded' },
  args: {
    isPending: false,
    isError: false,
    onRetry: fn(),
    children: (
      <div className="p-6">
        <h2 className="text-xl font-bold">Detail title</h2>
        <p className="mt-2 text-sm text-muted-foreground">
          Page content rendered once the data has loaded.
        </p>
      </div>
    ),
  },
} satisfies Meta<typeof DetailPageLayout>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Content: Story = {};

export const Pending: Story = {
  args: { isPending: true },
};

export const ErrorState: Story = {
  args: { isError: true },
};
