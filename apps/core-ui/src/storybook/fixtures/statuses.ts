import {
  DEFAULT_TEST_STATUSES,
  TEST_STATUS_GROUPS,
} from '@total-report/core-schema/constants';
import {
  toStatusGroupResponse,
  toStatusResponse,
} from '@/storybook/converters/status-response.js';
import { apiMock } from '@/storybook/mocks/api-mock.js';

export const statusFixtures = {
  passed: DEFAULT_TEST_STATUSES.PASSED,
  failed: DEFAULT_TEST_STATUSES.FAILED,
  skipped: DEFAULT_TEST_STATUSES.SKIPPED,
  passedGroup: TEST_STATUS_GROUPS.PASSED_GROUP,
  failedGroup: TEST_STATUS_GROUPS.FAILED_GROUP,
  skippedGroup: TEST_STATUS_GROUPS.SKIPPED_GROUP,
} as const;

/** MSW handlers for the common passed/failed status + group pair. */
export function statusHandlers(
  ...statuses: (keyof typeof DEFAULT_TEST_STATUSES)[]
) {
  const keys = statuses.length > 0 ? statuses : (['PASSED', 'FAILED'] as const);
  const handlers = [];
  const seenGroupIds = new Set<string>();

  for (const key of keys) {
    const status = DEFAULT_TEST_STATUSES[key];
    handlers.push(apiMock.readTestStatus(status.id, toStatusResponse(status)));

    const group = Object.values(TEST_STATUS_GROUPS).find(
      g => g.id === status.groupId,
    );
    if (group && !seenGroupIds.has(group.id)) {
      seenGroupIds.add(group.id);
      handlers.push(
        apiMock.readTestStatusGroup(group.id, toStatusGroupResponse(group)),
      );
    }
  }

  return handlers;
}

export function statusPairHandlers(
  status: (typeof DEFAULT_TEST_STATUSES)[keyof typeof DEFAULT_TEST_STATUSES],
) {
  const group = Object.values(TEST_STATUS_GROUPS).find(
    g => g.id === status.groupId,
  );
  return [
    apiMock.readTestStatus(status.id, toStatusResponse(status)),
    ...(group
      ? [apiMock.readTestStatusGroup(group.id, toStatusGroupResponse(group))]
      : []),
  ];
}
