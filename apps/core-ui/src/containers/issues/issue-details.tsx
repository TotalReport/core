import { Link } from '@modern-js/runtime/router';
import type { IssuePatch } from '@total-report/core-contract/client';
import { format } from 'date-fns';
import { useEffect, useState } from 'react';
import { Button } from '@/components/ui/button.jsx';
import { Input } from '@/components/ui/input.jsx';
import { Label } from '@/components/ui/label.jsx';
import { DetailPageLayout } from '@/containers/detail/detail-page-layout.js';
import { EntityAuditFields } from '@/containers/detail/entity-audit.js';
import { MetaField, MetaGrid } from '@/containers/detail/meta-grid.js';
import { IssueMarkdown } from '@/containers/issues/issue-markdown.js';
import {
  IssueOpenPill,
  IssueSeverityPill,
} from '@/containers/issues/issue-pills.js';
import { usePatchIssue } from '@/hooks/api/issues/use-mutation-issues.js';
import { useReadIssue } from '@/hooks/api/issues/use-read-issue.js';
import {
  asIssueSeverity,
  ISSUE_SEVERITIES,
  type IssueSeverity,
  issueSeverityLabel,
} from '@/lib/issues.js';

const NAME_MAX = 256;
const URL_MAX = 2048;
const DESCRIPTION_MAX = 32768;
const URL_PATTERN = /^https?:\/\/\S+$/;

type IssueDraft = {
  name: string;
  url: string;
  description: string;
  severity: IssueSeverity | null;
  closed: boolean;
};

const descriptionValue = (description: string) =>
  description.trim().length === 0 ? null : description;

const nameError = (name: string) => {
  const value = name.trim();
  if (value.length === 0) {
    return 'Name is required.';
  }
  if (value.length > NAME_MAX) {
    return 'Name is longer than 256 characters.';
  }
  return null;
};

const urlError = (url: string) => {
  if (url.length === 0 || url.length > URL_MAX || !URL_PATTERN.test(url)) {
    return 'Enter an http or https URL.';
  }
  return null;
};

const descriptionError = (description: string) => {
  if (description.length > DESCRIPTION_MAX) {
    return 'Description is longer than 32 KiB.';
  }
  return null;
};

export function IssueDetails({ issueId }: { issueId: string }) {
  const issueQuery = useReadIssue({ issueId });
  const patchIssue = usePatchIssue();
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState<IssueDraft | null>(null);
  const issue = issueQuery.data?.body;

  // biome-ignore lint/correctness/useExhaustiveDependencies: reset the editor when navigating to another issue
  useEffect(() => {
    setEditing(false);
    setDraft(null);
  }, [issueId]);

  const nameProblem = draft ? nameError(draft.name) : null;
  const urlProblem = draft ? urlError(draft.url) : null;
  const descriptionProblem = draft ? descriptionError(draft.description) : null;
  const dirty =
    issue != null && draft != null
      ? draft.name.trim() !== issue.name ||
        draft.url !== issue.url ||
        descriptionValue(draft.description) !== issue.description ||
        draft.severity !== asIssueSeverity(issue.severity) ||
        draft.closed !== (issue.closedTimestamp != null)
      : false;
  const canSave =
    dirty &&
    nameProblem == null &&
    urlProblem == null &&
    descriptionProblem == null &&
    !patchIssue.isPending;

  const startEdit = () => {
    if (!issue) {
      return;
    }
    setDraft({
      name: issue.name,
      url: issue.url,
      description: issue.description ?? '',
      severity: asIssueSeverity(issue.severity),
      closed: issue.closedTimestamp != null,
    });
    setEditing(true);
  };

  const save = () => {
    if (!issue || !draft || !canSave) {
      return;
    }
    const body: IssuePatch = {};
    const name = draft.name.trim();
    if (name !== issue.name) {
      body.name = name;
    }
    if (draft.url !== issue.url) {
      body.url = draft.url;
    }
    const description = descriptionValue(draft.description);
    if (description !== issue.description) {
      body.description = description;
    }
    if (draft.severity !== asIssueSeverity(issue.severity)) {
      body.severity = draft.severity;
    }
    if (draft.closed !== (issue.closedTimestamp != null)) {
      body.closedTimestamp = draft.closed ? new Date().toISOString() : null;
    }
    patchIssue.mutate(
      { path: { id: issue.id }, body },
      {
        onSuccess: () => {
          setEditing(false);
          setDraft(null);
        },
      },
    );
  };

  const severity = draft ? draft.severity : asIssueSeverity(issue?.severity);
  const closed = draft ? draft.closed : issue?.closedTimestamp != null;

  return (
    <DetailPageLayout
      isPending={issueQuery.isPending}
      isError={issueQuery.isError}
      onRetry={() => {
        issueQuery.refetch();
      }}
    >
      {issue ? (
        <div className="flex h-full flex-col gap-4 overflow-auto p-4">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="min-w-0 flex-1">
              <h1 className="text-xl font-bold">{issue.id}</h1>
              {editing && draft ? (
                <div className="mt-3 flex max-w-xl flex-col gap-3">
                  <div>
                    <Label htmlFor="issue-name">Name</Label>
                    <Input
                      id="issue-name"
                      className="mt-1"
                      value={draft.name}
                      disabled={patchIssue.isPending}
                      aria-invalid={nameProblem != null}
                      onChange={event =>
                        setDraft({ ...draft, name: event.target.value })
                      }
                    />
                    {nameProblem ? (
                      <p className="mt-1 text-sm text-destructive" role="alert">
                        {nameProblem}
                      </p>
                    ) : null}
                  </div>
                  <div>
                    <Label htmlFor="issue-url">URL</Label>
                    <Input
                      id="issue-url"
                      className="mt-1"
                      value={draft.url}
                      disabled={patchIssue.isPending}
                      aria-invalid={urlProblem != null}
                      onChange={event =>
                        setDraft({ ...draft, url: event.target.value })
                      }
                    />
                    {urlProblem ? (
                      <p className="mt-1 text-sm text-destructive" role="alert">
                        {urlProblem}
                      </p>
                    ) : null}
                  </div>
                </div>
              ) : (
                <>
                  <p className="text-sm">{issue.name}</p>
                  <a
                    className="text-sm text-muted-foreground underline-offset-4 hover:underline"
                    href={issue.url}
                    target="_blank"
                    rel="noreferrer"
                  >
                    {issue.url}
                  </a>
                </>
              )}
            </div>
            <div className="flex flex-wrap items-center gap-2">
              {editing ? (
                <>
                  <Button
                    size="sm"
                    variant="ghost"
                    disabled={patchIssue.isPending}
                    onClick={() => {
                      setEditing(false);
                      setDraft(null);
                    }}
                  >
                    Cancel
                  </Button>
                  <Button size="sm" disabled={!canSave} onClick={save}>
                    Save
                  </Button>
                </>
              ) : (
                <Button size="sm" variant="outline" onClick={startEdit}>
                  Edit
                </Button>
              )}
              <Button asChild size="sm" variant="outline">
                <Link to={`/tests?issueId=${encodeURIComponent(issue.id)}`}>
                  Tests
                </Link>
              </Button>
            </div>
          </div>
          <MetaGrid>
            <MetaField label="Severity">
              <div className="flex flex-wrap items-center gap-2">
                <IssueSeverityPill severity={severity} />
                {editing && draft
                  ? [...ISSUE_SEVERITIES, null].map(choice => (
                      <Button
                        key={choice ?? 'unset'}
                        size="sm"
                        variant={severity === choice ? 'default' : 'outline'}
                        disabled={severity === choice || patchIssue.isPending}
                        onClick={() => setDraft({ ...draft, severity: choice })}
                      >
                        {issueSeverityLabel(choice)}
                      </Button>
                    ))
                  : null}
              </div>
            </MetaField>
            <MetaField label="Status">
              <div className="flex flex-wrap items-center gap-2">
                <IssueOpenPill
                  closedTimestamp={
                    closed ? (issue.closedTimestamp ?? '') : null
                  }
                />
                {editing && draft ? (
                  draft.closed ? (
                    <Button
                      size="sm"
                      variant="outline"
                      disabled={patchIssue.isPending}
                      onClick={() => setDraft({ ...draft, closed: false })}
                    >
                      Reopen
                    </Button>
                  ) : (
                    <Button
                      size="sm"
                      variant="outline"
                      disabled={patchIssue.isPending}
                      onClick={() => setDraft({ ...draft, closed: true })}
                    >
                      Close
                    </Button>
                  )
                ) : null}
              </div>
            </MetaField>
            <EntityAuditFields entity={issue} />
            {closed && issue.closedTimestamp ? (
              <MetaField label="Closed">
                {format(new Date(issue.closedTimestamp), 'PPpp')}
              </MetaField>
            ) : null}
          </MetaGrid>
          {editing && draft ? (
            <div className="max-w-3xl">
              <Label htmlFor="issue-description">Description</Label>
              <textarea
                id="issue-description"
                className="mt-1 min-h-40 w-full rounded-md border bg-background px-3 py-2 text-sm"
                value={draft.description}
                disabled={patchIssue.isPending}
                aria-invalid={descriptionProblem != null}
                onChange={event =>
                  setDraft({ ...draft, description: event.target.value })
                }
              />
              {descriptionProblem ? (
                <p className="mt-1 text-sm text-destructive" role="alert">
                  {descriptionProblem}
                </p>
              ) : null}
              {patchIssue.isError ? (
                <p className="mt-1 text-sm text-destructive" role="alert">
                  Could not save the issue.
                </p>
              ) : null}
            </div>
          ) : issue.description ? (
            <IssueMarkdown content={issue.description} />
          ) : (
            <p className="text-sm text-muted-foreground">No description.</p>
          )}
        </div>
      ) : null}
    </DetailPageLayout>
  );
}
