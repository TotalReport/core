import type { Meta, StoryObj } from '@storybook/react';
import { fn } from 'storybook/test';
import { withSize } from '@/storybook/decorators/index.js';
import { SelectableListRow } from './selectable-list-row.jsx';

const fiveMinutesAgo = new Date(Date.now() - 1000 * 60 * 5).toISOString();

const meta = {
  title: 'Host/List/SelectableListRow',
  component: SelectableListRow,
  decorators: [withSize({ width: 400 })],
  args: {
    title: 'Nightly regression',
    timestamp: fiveMinutesAgo,
    selected: false,
    onClick: fn(),
  },
} satisfies Meta<typeof SelectableListRow>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};

export const Selected: Story = {
  args: { selected: true },
};

export const WithMetaAndBody: Story = {
  args: {
    meta: <div className="text-xs text-muted-foreground">Launch #128</div>,
    body: (
      <div className="rounded bg-muted px-2 py-1 text-xs">
        5 passed, 2 failed
      </div>
    ),
    footer: <div className="text-xs text-muted-foreground">env=ci</div>,
  },
};

export const AsAnchor: Story = {
  args: {
    as: 'a',
    href: '#launch-128',
    onClick: fn(e => e.preventDefault()),
  },
};
