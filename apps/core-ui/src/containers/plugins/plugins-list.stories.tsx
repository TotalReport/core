import type { Meta, StoryObj } from '@storybook/react';
import type { FindPluginsResponse } from '@total-report/core-contract/client';
import { withQueryClient } from '@/storybook/decorators/index.js';
import { apiMock } from '@/storybook/mocks/api-mock.js';
import { PluginsList } from './plugins-list.jsx';

const timestamps = {
  createdTimestamp: '2026-12-01T10:00:00.000Z',
  installedTimestamp: '2026-12-01T10:00:00.000Z',
  updatedTimestamp: '2026-12-01T10:00:00.000Z',
};

const sample: FindPluginsResponse = {
  items: [
    {
      id: 'text',
      name: 'Text',
      version: '1.0.0',
      apiVersion: 1,
      description: 'Markdown text dashboard widget.',
      source: 'default',
      createdByUserId: null,
      updatedByUserId: null,
      state: 'installed',
      widgetTypeIds: ['text'],
      ...timestamps,
    },
    {
      id: 'unique-test-status-counts',
      name: 'Unique test status counts',
      version: '1.0.0',
      apiVersion: 1,
      source: 'default',
      createdByUserId: null,
      updatedByUserId: null,
      state: 'uninstalled',
      widgetTypeIds: [],
      ...timestamps,
    },
    {
      id: 'flaky-tests',
      name: 'Flaky tests',
      version: '1.2.0',
      apiVersion: 1,
      source: 'uploaded',
      createdByUserId: 1,
      updatedByUserId: 1,
      state: 'upgrading',
      targetVersion: '1.3.0',
      widgetTypeIds: ['flaky-tests'],
      ...timestamps,
    },
    {
      id: 'release-gates',
      name: 'Release gates',
      version: '0.1.0',
      apiVersion: 1,
      source: 'uploaded',
      createdByUserId: 1,
      updatedByUserId: 1,
      state: 'failed',
      error: 'Migration 0002_gates.sql failed: relation "gate" does not exist',
      targetVersion: '0.1.0',
      widgetTypeIds: [],
      ...timestamps,
    },
  ],
};

const meta = {
  title: 'Containers/Plugins/List',
  component: PluginsList,
  decorators: [withQueryClient()],
} satisfies Meta<typeof PluginsList>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Success: Story = {
  parameters: {
    msw: {
      handlers: [
        apiMock.findPlugins(sample),
        apiMock.readPluginUninstallImpact('text', {
          widgetTypes: [{ id: 'text', title: 'Text' }],
          dashboards: [
            {
              id: '019b0000-0000-7000-8000-000000000001',
              title: 'Release health',
              widgetCount: 3,
            },
          ],
          widgetCount: 3,
        }),
      ],
    },
  },
};

export const Empty: Story = {
  parameters: { msw: { handlers: [apiMock.findPlugins({ items: [] })] } },
};

export const Loading: Story = {
  parameters: { msw: { handlers: [apiMock.findPluginsInfinite()] } },
};

export const ErrorState: Story = {
  parameters: {
    msw: {
      handlers: [
        apiMock.findPluginsCustom(500, { error: 'Internal server error' }),
      ],
    },
  },
};
