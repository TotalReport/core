import { Badge } from '@/components/ui/badge.jsx';
import {
  asIssueSeverity,
  issueSeverityLabel,
  type IssueSeverity,
} from '@/lib/issues.js';
import { cn } from '@/lib/utils.js';

const severityClassName: Record<IssueSeverity | 'unset', string> = {
  blocker: 'bg-red-600 text-white dark:bg-red-500',
  critical: 'bg-orange-600 text-white dark:bg-orange-500',
  normal: 'bg-amber-400 text-amber-950',
  minor: 'bg-blue-600 text-white dark:bg-blue-500',
  trivial: 'bg-zinc-500 text-white dark:bg-zinc-400 dark:text-zinc-950',
  unset: 'border-border bg-background text-muted-foreground',
};

export function IssueSeverityPill({ severity }: { severity: unknown }) {
  const value = asIssueSeverity(severity);
  const label = issueSeverityLabel(severity);
  return (
    <Badge
      variant="outline"
      className={cn('border-transparent', severityClassName[value ?? 'unset'])}
      aria-label={`Severity ${label}`}
    >
      {label}
    </Badge>
  );
}

export function IssueOpenPill({
  closedTimestamp,
}: {
  closedTimestamp: string | null;
}) {
  const closed = closedTimestamp != null;
  return (
    <Badge
      variant="outline"
      className={cn(
        closed
          ? 'border-transparent bg-green-700 text-white dark:bg-green-600'
          : 'border-sky-700 bg-background text-sky-800 dark:border-sky-400 dark:text-sky-300',
      )}
    >
      {closed ? 'Closed' : 'Open'}
    </Badge>
  );
}
