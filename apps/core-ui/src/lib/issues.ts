export const ISSUE_SEVERITIES = [
  'blocker',
  'critical',
  'normal',
  'minor',
  'trivial',
] as const;

export type IssueSeverity = (typeof ISSUE_SEVERITIES)[number];

export const ISSUE_REPORT_STATUSES = [
  'reproduced',
  'notReproduced',
  'unknown',
] as const;

export const issueStatusLabel = (status: string) => {
  switch (status) {
    case 'reproduced':
      return 'Reproduced';
    case 'notReproduced':
      return 'Not reproduced';
    case 'unknown':
      return 'Unknown';
    default:
      return status;
  }
};

export const asIssueSeverity = (value: unknown): IssueSeverity | null => {
  if (
    value === 'blocker' ||
    value === 'critical' ||
    value === 'normal' ||
    value === 'minor' ||
    value === 'trivial'
  ) {
    return value;
  }
  return null;
};

const SEVERITY_LABELS: Record<IssueSeverity, string> = {
  blocker: 'Blocker',
  critical: 'Critical',
  normal: 'Normal',
  minor: 'Minor',
  trivial: 'Trivial',
};

export const issueSeverityLabel = (severity: unknown) => {
  const value = asIssueSeverity(severity);
  return value ? SEVERITY_LABELS[value] : 'Unset';
};

export const isReproducedWhileClosed = (row: {
  status: string;
  closedTimestamp: string | null;
  testStartedTimestamp: string;
}) => {
  if (row.status !== 'reproduced' || row.closedTimestamp == null) {
    return false;
  }
  return (
    new Date(row.testStartedTimestamp).getTime() >=
    new Date(row.closedTimestamp).getTime()
  );
};
