export const auditResponse = <T extends number | null>(row: {
  createdTimestamp: Date;
  createdByUserId: T;
  updatedTimestamp: Date;
  updatedByUserId: T;
}) => ({
  createdTimestamp: row.createdTimestamp.toISOString(),
  createdByUserId: row.createdByUserId,
  updatedTimestamp: row.updatedTimestamp.toISOString(),
  updatedByUserId: row.updatedByUserId,
});
