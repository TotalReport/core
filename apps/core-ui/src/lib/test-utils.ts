import type { StatusGroupEntity } from '@/hooks/api/status-groups/use-find-status-groups.js';
import type { StatusEntity } from '@/hooks/api/statuses/use-find-statuses.jsx';
import type { TestEntity } from '@/hooks/api/test-entities/use-find-test-entities.js';

export type FormattedTestEntity = {
  id: string;
  title: string;
  status?: {
    id: string;
    name: string;
    color: string;
    createdTimestamp: string;
    group: {
      id: string;
      name: string;
      color: string;
      createdTimestamp: string;
    };
  };
  startedTimestamp: string;
  finishedTimestamp?: string | null;
  entityType: string;
  testCaseId?: string | null;
  parametersHash?: string | null;
};

export function formatTestEntity(
  test: TestEntity,
  statuses: StatusEntity[],
  statusGroups: StatusGroupEntity[],
): FormattedTestEntity {
  return {
    id: test.id,
    title: test.name,
    status: formatStatus(test.statusId, statuses, statusGroups),
    startedTimestamp: test.startedTimestamp,
    finishedTimestamp: test.finishedTimestamp,
    entityType: test.entityType,
    testCaseId: test.testCaseId,
    parametersHash: test.parametersHash,
  };
}

export function formatTestDetails(
  test: Pick<
    TestEntity,
    | 'id'
    | 'name'
    | 'statusId'
    | 'startedTimestamp'
    | 'finishedTimestamp'
    | 'testCaseId'
    | 'parametersHash'
  >,
  statuses: StatusEntity[],
  statusGroups: StatusGroupEntity[],
  entityType: string,
): FormattedTestEntity {
  return {
    id: test.id,
    title: test.name,
    status: formatStatus(test.statusId, statuses, statusGroups),
    startedTimestamp: test.startedTimestamp,
    finishedTimestamp: test.finishedTimestamp,
    entityType: entityType,
    testCaseId: test.testCaseId,
    parametersHash: test.parametersHash,
  };
}

function formatStatus(
  statusId: string | undefined,
  statuses: StatusEntity[],
  statusGroups: StatusGroupEntity[],
): FormattedTestEntity['status'] {
  if (!statusId) return undefined;

  const status = statuses.find(status => status.id === statusId);
  if (!status) return undefined;

  const group = statusGroups.find(group => group.id === status.groupId);
  if (!group) return undefined;

  return {
    id: status.id,
    name: status.title,
    color: status.color,
    createdTimestamp: status.createdTimestamp,
    group: {
      id: group.id,
      name: group.title,
      color: group.color,
      createdTimestamp: group.createdTimestamp,
    },
  };
}

export function getTestTypeFromEntityType(
  entityType: string,
): 'test' | 'beforeTest' | 'afterTest' {
  switch (entityType) {
    case 'beforeTest':
      return 'beforeTest';
    case 'afterTest':
      return 'afterTest';
    default:
      return 'test';
  }
}

export function getDisplayNameForEntityType(entityType: string): string {
  switch (entityType) {
    case 'beforeTest':
      return 'Before Test';
    case 'afterTest':
      return 'After Test';
    default:
      return 'Test';
  }
}
