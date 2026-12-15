import type { Meta, StoryObj } from '@storybook/react';
import { expect, fn } from 'storybook/test';
import { ErrorRetry } from './error-retry.jsx';

const meta = {
  title: 'UI/ErrorRetry',
  component: ErrorRetry,
  parameters: { layout: 'centered' },
  args: { onRetry: fn() },
} satisfies Meta<typeof ErrorRetry>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {
  play: async ({ args, canvas, userEvent }) => {
    await userEvent.click(canvas.getByRole('button'));
    await expect(args.onRetry).toHaveBeenCalledOnce();
  },
};

export const CustomLabel: Story = {
  args: { label: 'Failed to load launches', title: 'Reload launches' },
};
