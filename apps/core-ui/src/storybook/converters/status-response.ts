import type {
  ReadTestStatusGroupResponse,
  ReadTestStatusResponse,
} from '@total-report/core-contract/client';

export function toStatusGroupResponse(group: {
  id: string;
  title: string;
  color: string;
}): ReadTestStatusGroupResponse {
  return {
    id: group.id,
    title: group.title,
    color: group.color,
    createdTimestamp: '2024-01-01T10:00:00Z',
  };
}

export function toStatusResponse(status: {
  id: string;
  title: string;
  groupId: string;
  color: string;
}): ReadTestStatusResponse {
  return {
    id: status.id,
    title: status.title,
    groupId: status.groupId,
    color: status.color,
    createdTimestamp: '2024-01-01T10:00:00Z',
  };
}
