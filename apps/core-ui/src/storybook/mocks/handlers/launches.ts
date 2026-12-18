import { DEFAULT_TEST_STATUSES } from '@total-report/core-schema/constants';
import { FIXTURE_IDS } from '@/storybook/fixtures/ids.js';
import {
  emptyLaunches,
  sampleLaunchDetail,
  sampleLaunches,
} from '@/storybook/fixtures/launches.js';
import { statusHandlers } from '@/storybook/fixtures/statuses.js';
import { apiMock } from '@/storybook/mocks/api-mock.js';

export function launchesListSuccessHandlers() {
  return [
    apiMock.findLaunches({ limit: 10, offset: 0 }, sampleLaunches),
    apiMock.findTestEntitiesCountsByStatuses(
      { distinct: true, launchId: FIXTURE_IDS.launchA },
      [
        {
          entityType: 'test',
          statusGroupId: DEFAULT_TEST_STATUSES.PASSED.groupId,
          statusId: DEFAULT_TEST_STATUSES.PASSED.id,
          count: 5,
        },
        {
          entityType: 'test',
          statusGroupId: DEFAULT_TEST_STATUSES.FAILED.groupId,
          statusId: DEFAULT_TEST_STATUSES.FAILED.id,
          count: 2,
        },
      ],
    ),
    apiMock.findTestEntitiesCountsByStatuses(
      { distinct: true, launchId: FIXTURE_IDS.launchB },
      [
        {
          entityType: 'test',
          statusGroupId: DEFAULT_TEST_STATUSES.FAILED.groupId,
          statusId: DEFAULT_TEST_STATUSES.FAILED.id,
          count: 3,
        },
      ],
    ),
    apiMock.findTestEntitiesCountsByStatuses(
      { distinct: true, launchId: FIXTURE_IDS.launchC },
      [],
    ),
    ...statusHandlers('PASSED', 'FAILED'),
  ];
}

export function launchesListEmptyHandlers() {
  return [apiMock.findLaunches({ limit: 10, offset: 0 }, emptyLaunches)];
}

export function launchesListLoadingHandlers() {
  return [apiMock.findLaunchesInfinite({ limit: 10, offset: 0 })];
}

export function launchesListErrorHandlers() {
  return [
    apiMock.findLaunchesCustom({ limit: 10, offset: 0 }, 500, {
      error: 'Internal server error',
    }),
  ];
}

export function launchDetailSuccessHandlers() {
  return [
    apiMock.readLaunch(FIXTURE_IDS.launchA, sampleLaunchDetail),
    apiMock.countIssuesBySeverity(FIXTURE_IDS.launchA, {
      items: [
        { severity: 'blocker', count: 2, reproducedWhileClosedCount: 1 },
      ],
    }),
    apiMock.findTestEntitiesCountsByStatuses(
      { distinct: true, launchId: FIXTURE_IDS.launchA },
      [
        {
          entityType: 'test',
          statusGroupId: DEFAULT_TEST_STATUSES.PASSED.groupId,
          statusId: DEFAULT_TEST_STATUSES.PASSED.id,
          count: 5,
        },
        {
          entityType: 'test',
          statusGroupId: DEFAULT_TEST_STATUSES.FAILED.groupId,
          statusId: DEFAULT_TEST_STATUSES.FAILED.id,
          count: 2,
        },
      ],
    ),
    ...statusHandlers('PASSED', 'FAILED'),
  ];
}

export function launchDetailLoadingHandlers() {
  return [apiMock.readLaunchInfinite(FIXTURE_IDS.launchA)];
}

export function launchDetailErrorHandlers() {
  return [
    apiMock.readLaunchCustom(FIXTURE_IDS.launchA, 500, {
      error: 'Internal server error',
    }),
  ];
}
