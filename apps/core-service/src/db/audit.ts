export const creationAudit = (userId: number, now: Date = new Date()) => ({
  createdTimestamp: now,
  createdByUserId: userId,
  updatedTimestamp: now,
  updatedByUserId: userId,
});

export const updateAudit = (userId: number) => ({
  updatedTimestamp: new Date(),
  updatedByUserId: userId,
});

export type AuditFields<T extends number | null = number> = {
  createdTimestamp: Date;
  createdByUserId: T;
  updatedTimestamp: Date;
  updatedByUserId: T;
};

export const auditFields = <T extends number | null>(
  row: AuditFields<T>,
): AuditFields<T> => ({
  createdTimestamp: row.createdTimestamp,
  createdByUserId: row.createdByUserId,
  updatedTimestamp: row.updatedTimestamp,
  updatedByUserId: row.updatedByUserId,
});
