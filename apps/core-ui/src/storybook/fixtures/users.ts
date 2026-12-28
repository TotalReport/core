import type { User } from '@total-report/core-contract/client';

export const sampleAudit = {
  createdTimestamp: '2026-12-01T10:00:00.000Z',
  createdByUserId: 1,
  updatedTimestamp: '2026-12-01T10:00:00.000Z',
  updatedByUserId: 1,
};

export const sampleUser: User = {
  id: 1,
  type: 'user',
  name: 'Test User',
  email: 'test@example.com',
  isActive: true,
  isEmailVerified: true,
  createdTimestamp: '2026-12-01T10:00:00.000Z',
};
