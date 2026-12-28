import { Link } from '@modern-js/runtime/router';
import type { TestError, TestIssue } from '@total-report/core-contract/client';
import { useState } from 'react';
import { Button } from '@/components/ui/button.jsx';
import { EntityAuditInline } from '@/containers/detail/entity-audit.js';
import { IssueMarkdown } from '@/containers/issues/issue-markdown.js';
import { useFindTestIssues } from '@/hooks/api/issues/use-find-test-issues.js';
import { usePatchTestIssue } from '@/hooks/api/issues/use-mutation-issues.js';
import { useFindTestErrors } from '@/hooks/api/test-errors/use-find-test-errors.js';
import {
  isReproducedWhileClosed,
  issueSeverityLabel,
  issueStatusLabel,
} from '@/lib/issues.js';

export function TestDetailsIssues({ testId }: { testId: string }) {
  const issuesQuery = useFindTestIssues({
    filters: { testId },
    enabled: testId.length > 0,
  });
  const errorsQuery = useFindTestErrors({ testId, enabled: testId.length > 0 });
  const issues: TestIssue[] = issuesQuery.data?.body.items ?? [];
  const testErrors = ((errorsQuery.data?.body ?? []) as TestError[]).filter(
    (error: TestError) => error.stepId == null,
  );

  return (
    <section className="flex flex-col gap-3">
      <h3 className="text-sm font-medium text-muted-foreground">Issues</h3>
      {issuesQuery.isPending ? (
        <p className="text-sm text-muted-foreground">Loading issues…</p>
      ) : issuesQuery.isError ? (
        <p className="text-sm text-destructive">Could not load issues.</p>
      ) : issues.length === 0 ? (
        <p className="text-sm text-muted-foreground">No issues.</p>
      ) : (
        <ul className="flex flex-col gap-3">
          {issues.map((issue: TestIssue) => (
            <TestIssueReport key={issue.id} issue={issue} />
          ))}
        </ul>
      )}
      <h3 className="text-sm font-medium text-muted-foreground">Errors</h3>
      {errorsQuery.isPending ? (
        <p className="text-sm text-muted-foreground">Loading errors…</p>
      ) : errorsQuery.isError ? (
        <p className="text-sm text-destructive">Could not load errors.</p>
      ) : testErrors.length === 0 ? (
        <p className="text-sm text-muted-foreground">No test errors.</p>
      ) : (
        <ul className="flex flex-col gap-2">
          {testErrors.map(error => (
            <li key={error.id} className="rounded-md border p-3">
              <div className="text-sm font-medium">{error.name}</div>
              <pre className="mt-1 whitespace-pre-wrap text-xs">
                {error.message}
              </pre>
              <EntityAuditInline entity={error} />
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

const REPORT_STATUSES = ['reproduced', 'notReproduced', 'unknown'] as const;

function TestIssueReport({ issue }: { issue: TestIssue }) {
  const [deciding, setDeciding] = useState(false);
  const patchReport = usePatchTestIssue();
  const highlighted = isReproducedWhileClosed(issue);

  return (
    <li
      className={
        highlighted
          ? 'rounded-md border border-destructive/50 bg-destructive/10 p-3'
          : 'rounded-md border p-3'
      }
    >
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <Link
          to={`/issues/${encodeURIComponent(issue.issueId)}`}
          className="font-medium underline-offset-4 hover:underline"
        >
          {issue.issueId}
        </Link>
        <span className="text-xs text-muted-foreground">
          {issueStatusLabel(issue.status)}
          {' · '}
          {issueSeverityLabel(issue.severity)}
          {highlighted ? ' · closed but reproduced' : ''}
        </span>
      </div>
      <div className="text-sm">{issue.name}</div>
      <EntityAuditInline entity={issue} />
      {issue.description ? (
        <div className="mt-2">
          <IssueMarkdown content={issue.description} />
        </div>
      ) : null}
      {deciding ? (
        <div className="mt-2 flex flex-wrap gap-2">
          {REPORT_STATUSES.map(status => (
            <Button
              key={status}
              size="sm"
              variant={issue.status === status ? 'default' : 'outline'}
              disabled={issue.status === status || patchReport.isPending}
              onClick={() =>
                patchReport.mutate(
                  { path: { id: issue.id }, body: { status } },
                  { onSuccess: () => setDeciding(false) },
                )
              }
            >
              {issueStatusLabel(status)}
            </Button>
          ))}
          <Button
            size="sm"
            variant="ghost"
            disabled={patchReport.isPending}
            onClick={() => setDeciding(false)}
          >
            Cancel
          </Button>
        </div>
      ) : (
        <div className="mt-2">
          <Button size="sm" variant="outline" onClick={() => setDeciding(true)}>
            Decide
          </Button>
        </div>
      )}
    </li>
  );
}
