import type {
  FindLaunchesResponse,
  LaunchResponse,
} from '@/storybook/mocks/api-mock.js';
import { FIXTURE_IDS } from './ids.js';

const now = () => new Date().toISOString();

export const sampleLaunches: FindLaunchesResponse = {
  pagination: { total: 3, limit: 10, offset: 0 },
  items: [
    {
      id: FIXTURE_IDS.launchA,
      title: 'Launch A',
      startedTimestamp: now(),
      attributes: [],
    },
    {
      id: FIXTURE_IDS.launchB,
      title: 'Launch B',
      startedTimestamp: now(),
      attributes: [],
    },
    {
      id: FIXTURE_IDS.launchC,
      title: 'Launch C',
      startedTimestamp: now(),
      attributes: [],
    },
  ],
};

export const emptyLaunches: FindLaunchesResponse = {
  pagination: { total: 0, limit: 10, offset: 0 },
  items: [],
};

export const sampleLaunchDetail: LaunchResponse = {
  id: FIXTURE_IDS.launchA,
  title: 'Launch A',
  startedTimestamp: now(),
  attributes: [{ key: 'env', value: 'ci' }],
};
