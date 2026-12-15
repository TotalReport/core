import type { Meta, StoryObj } from '@storybook/react';
import { withSize } from '@/storybook/decorators/index.js';
import { MetaField, MetaGrid } from './meta-grid.jsx';

const meta = {
  title: 'Host/Detail/MetaGrid',
  component: MetaGrid,
  decorators: [withSize({ width: 640 })],
  parameters: { layout: 'padded' },
  args: {
    children: [
      <MetaField key="started" label="Started">
        15 Dec 2026, 13:35
      </MetaField>,
      <MetaField key="finished" label="Finished">
        15 Dec 2026, 13:40
      </MetaField>,
      <MetaField key="owner" label="Owner">
        qa
      </MetaField>,
      <MetaField key="path" label="Business path">
        Checkout/Cart
      </MetaField>,
    ],
  },
} satisfies Meta<typeof MetaGrid>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};
