import type { Meta, StoryObj } from '@storybook/react';
import { FIXTURE_IDS } from '@/storybook/fixtures/ids.js';
import { DashboardSlot } from './dashboard-slot.jsx';

const meta = {
  title: 'Host/DashboardSlot',
  component: DashboardSlot,
  parameters: {
    layout: 'padded',
    docs: {
      description: {
        component:
          'Host extension seam for dashboard plugins. Today it renders its children unchanged; later the host composes registered plugins for the slot id.',
      },
    },
  },
  args: {
    id: 'launch-overview',
    context: { launchId: FIXTURE_IDS.launchA },
    children: (
      <div className="rounded-md border border-dashed p-4 text-sm text-muted-foreground">
        Placeholder content for slot <code>launch-overview</code>
      </div>
    ),
  },
} satisfies Meta<typeof DashboardSlot>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};
