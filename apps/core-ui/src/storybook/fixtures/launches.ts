import type {
  FindLaunchesResponse,
  ReadLaunchResponse,
} from '@total-report/core-contract/client';
import { FIXTURE_IDS } from './ids.js';
import { sampleAudit } from './users.js';

const now = () => new Date().toISOString();

export const sampleLaunches: FindLaunchesResponse = {
  pagination: { total: 3, limit: 10, offset: 0 },
  items: [
    {
      id: FIXTURE_IDS.launchA,
      name: 'Launch A',
      startedTimestamp: now(),
      attributes: [],
      ...sampleAudit,
    },
    {
      id: FIXTURE_IDS.launchB,
      name: 'Launch B',
      startedTimestamp: now(),
      attributes: [],
      ...sampleAudit,
    },
    {
      id: FIXTURE_IDS.launchC,
      name: 'Launch C',
      startedTimestamp: now(),
      attributes: [],
      ...sampleAudit,
    },
  ],
};

export const emptyLaunches: FindLaunchesResponse = {
  pagination: { total: 0, limit: 10, offset: 0 },
  items: [],
};

export const sampleLaunchDetail: ReadLaunchResponse = {
  id: FIXTURE_IDS.launchA,
  name: 'Launch A',
  startedTimestamp: now(),
  attributes: [{ key: 'env', value: 'ci' }],
  ...sampleAudit,
};
