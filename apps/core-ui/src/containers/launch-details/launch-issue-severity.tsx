import { Link } from '@modern-js/runtime/router';
import type { IssueSeverityCount } from '@total-report/core-contract/client';
import { useCountIssuesBySeverity } from '@/hooks/api/issues/use-count-issues-by-severity.js';
import { asIssueSeverity, issueSeverityLabel } from '@/lib/issues.js';

export function LaunchIssueSeverity({ launchId }: { launchId: string }) {
  const query = useCountIssuesBySeverity({ launchId });
  const items: IssueSeverityCount[] = query.data?.body.items ?? [];
  const blockers = items.find(
    (item: IssueSeverityCount) => item.severity === 'blocker',
  );

  return (
    <div className="col-span-2">
      <h3 className="pb-2 text-sm font-medium text-muted-foreground">Issues</h3>
      {query.isPending ? (
        <p className="text-sm text-muted-foreground">Loading issues…</p>
      ) : query.isError ? (
        <p className="text-sm text-destructive">Could not load issue counts.</p>
      ) : items.length === 0 ? (
        <p className="text-sm text-muted-foreground">No reproduced issues.</p>
      ) : (
        <div className="flex flex-col gap-2">
          {blockers && blockers.count > 0 ? (
            <p className="text-sm font-semibold">
              {blockers.count} blocker{blockers.count === 1 ? '' : 's'}
              {blockers.reproducedWhileClosedCount > 0
                ? ` (${blockers.reproducedWhileClosedCount} closed but reproduced)`
                : ''}
            </p>
          ) : null}
          <ul className="flex flex-col gap-1 text-sm">
            {items.map((item: IssueSeverityCount) => {
              const severity = asIssueSeverity(item.severity);
              const params = new URLSearchParams({ launchId });
              if (severity) {
                params.set('severity', severity);
              }
              return (
                <li key={severity ?? 'unset'}>
                  <Link
                    to={`/issues?${params.toString()}`}
                    className={
                      severity === 'blocker'
                        ? 'font-semibold underline-offset-4 hover:underline'
                        : 'underline-offset-4 hover:underline'
                    }
                  >
                    {issueSeverityLabel(item.severity)}
                  </Link>
                  {': '}
                  {item.count}
                  {item.reproducedWhileClosedCount > 0
                    ? ` (${item.reproducedWhileClosedCount} closed but reproduced)`
                    : ''}
                </li>
              );
            })}
          </ul>
        </div>
      )}
    </div>
  );
}
