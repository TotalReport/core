import type { Meta, StoryObj } from '@storybook/react';
import type { FindPackagesResponse } from '@total-report/core-contract/client';
import { BUILTIN_CODE_LANGUAGES } from '@total-report/core-contract/code-path';
import { DEFAULT_TEST_STATUSES } from '@total-report/core-schema/constants';
import { fn } from 'storybook/test';
import {
  withQueryClient,
  withRouter,
  withSize,
} from '@/storybook/decorators/index.js';
import { FIXTURE_IDS } from '@/storybook/fixtures/ids.js';
import { statusHandlers } from '@/storybook/fixtures/statuses.js';
import { apiMock } from '@/storybook/mocks/api-mock.js';
import { PackagesTree } from './packages-tree.jsx';

const sampleTree: FindPackagesResponse = {
  language: '',
  codeRefPrefix: '',
  nodes: [
    {
      type: 'branch',
      name: 'java',
      language: 'java',
      codeRef: '',
      statusCounts: {
        [DEFAULT_TEST_STATUSES.PASSED.id]: 3,
        [DEFAULT_TEST_STATUSES.FAILED.id]: 1,
      },
      hasChildren: true,
    },
    {
      type: 'test',
      name: 'No code location',
      language: '',
      codeRef: '',
      testId: FIXTURE_IDS.testA,
      launchId: FIXTURE_IDS.launchA,
      statusId: DEFAULT_TEST_STATUSES.PASSED.id,
      entityType: 'test',
      startedTimestamp: '2026-02-01T00:00:00.000Z',
      attributes: [{ key: 'suite', value: 'web' }, { value: 'smoke' }],
    },
  ],
};

const languageHandlers = [
  apiMock.findCodeLanguages({
    items: BUILTIN_CODE_LANGUAGES.map(language => ({
      ...language,
      builtin: true,
      createdTimestamp: '2026-01-01T00:00:00.000Z',
    })),
  }),
];

const meta = {
  title: 'Containers/Packages/PackagesTree',
  component: PackagesTree,
  decorators: [
    withQueryClient(),
    withRouter(),
    withSize({
      width: 480,
      height: 560,
      className: 'flex flex-col rounded-md border',
    }),
  ],
  args: {
    filters: {
      uniqueness: 'params' as const,
      'name~cnt': undefined,
      launchId: undefined,
      entityTypes: undefined,
      attr: undefined,
    },
    onFiltersChange: fn(),
  },
} satisfies Meta<typeof PackagesTree>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Success: Story = {
  parameters: {
    msw: {
      handlers: [
        apiMock.findPackages(sampleTree),
        ...languageHandlers,
        ...statusHandlers('PASSED', 'FAILED'),
      ],
    },
  },
};

export const Empty: Story = {
  parameters: {
    msw: {
      handlers: [
        apiMock.findPackages({
          language: '',
          codeRefPrefix: '',
          nodes: [],
        }),
        ...languageHandlers,
      ],
    },
  },
};

export const Loading: Story = {
  parameters: {
    msw: { handlers: [apiMock.findPackagesInfinite(), ...languageHandlers] },
  },
};

export const ErrorState: Story = {
  parameters: {
    msw: {
      handlers: [
        apiMock.findPackagesCustom(500, { error: 'Internal server error' }),
        ...languageHandlers,
      ],
    },
  },
};
