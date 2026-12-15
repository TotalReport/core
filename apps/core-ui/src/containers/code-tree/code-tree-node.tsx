import { Link } from '@modern-js/runtime/router';
import type { BusinessTreeUniqueness } from '@total-report/core-contract/tests';
import { ChevronDown, ChevronRight, FileText, Folder } from 'lucide-react';
import { useState } from 'react';
import { StatusDot } from '@/containers/test-statistics/status-dot.js';
import { useFindStatuses } from '@/hooks/api/statuses/use-find-statuses.js';
import {
  type CodeTreeNode,
  useFindCodeTree,
} from '@/hooks/api/tests/use-find-code-tree.js';
import { cn } from '@/lib/utils.js';

type Filters = {
  uniqueness?: BusinessTreeUniqueness;
  'title~cnt'?: string;
  attr?: string[];
  launchId?: string;
  correlationId?: string;
  entityTypes?: ('beforeTest' | 'test' | 'afterTest')[];
  statusIds?: string[];
};

type CodeTreeNodeRowProps = {
  node: CodeTreeNode;
  depth: number;
  filters: Filters;
  languageLabels: ReadonlyMap<string, string>;
};

export function CodeTreeNodeRow({
  node,
  depth,
  filters,
  languageLabels,
}: CodeTreeNodeRowProps) {
  if (node.type === 'test') {
    return (
      <div
        className="flex items-center gap-2 border-b border-border/60 px-3 py-2 text-sm hover:bg-muted/40"
        style={{ paddingLeft: 12 + depth * 16 }}
      >
        <FileText className="size-3.5 shrink-0 text-muted-foreground" />
        <Link
          to={`/tests/${node.testId}`}
          title={node.codePath || node.name}
          className="min-w-0 truncate font-medium text-foreground underline-offset-2 hover:underline"
        >
          {node.name}
        </Link>
        {node.statusId ? <StatusIdDot statusId={node.statusId} /> : null}
      </div>
    );
  }

  return (
    <CodeTreeBranchRow
      node={node}
      depth={depth}
      filters={filters}
      languageLabels={languageLabels}
    />
  );
}

function CodeTreeBranchRow({
  node,
  depth,
  filters,
  languageLabels,
}: {
  node: Extract<CodeTreeNode, { type: 'branch' }>;
  depth: number;
  filters: Filters;
  languageLabels: ReadonlyMap<string, string>;
}) {
  const [expanded, setExpanded] = useState(false);
  const childrenQuery = useFindCodeTree({
    filters,
    codeLanguage: node.codeLanguage,
    codePathPrefix: node.codePath,
    enabled: expanded,
  });

  const children =
    childrenQuery.data?.status === 200 ? childrenQuery.data.body.nodes : [];
  const label =
    node.codePath === ''
      ? (languageLabels.get(node.codeLanguage) ?? node.name)
      : node.name;

  return (
    <div>
      <button
        type="button"
        className="flex w-full items-center gap-2 border-b border-border/60 px-3 py-2 text-left text-sm hover:bg-muted/40"
        style={{ paddingLeft: 12 + depth * 16 }}
        onClick={() => setExpanded(value => !value)}
        aria-expanded={expanded}
        title={node.codePath || label}
      >
        {expanded ? (
          <ChevronDown className="size-3.5 shrink-0 text-muted-foreground" />
        ) : (
          <ChevronRight className="size-3.5 shrink-0 text-muted-foreground" />
        )}
        <Folder className="size-3.5 shrink-0 text-muted-foreground" />
        <span className="min-w-0 truncate font-medium">{label}</span>
        <BranchStatusSummary statusCounts={node.statusCounts} />
      </button>
      {expanded ? (
        <div>
          {childrenQuery.isPending ? (
            <div
              className="px-3 py-2 text-xs text-muted-foreground"
              style={{ paddingLeft: 28 + depth * 16 }}
            >
              Loading…
            </div>
          ) : null}
          {childrenQuery.isError ||
          (childrenQuery.data && childrenQuery.data.status !== 200) ? (
            <div
              className="px-3 py-2 text-xs text-destructive"
              style={{ paddingLeft: 28 + depth * 16 }}
            >
              Failed to load children
            </div>
          ) : null}
          {children.map(child => (
            <CodeTreeNodeRow
              key={
                child.type === 'branch'
                  ? `b:${child.codeLanguage}:${child.codePath}`
                  : `t:${child.testId}`
              }
              node={child}
              depth={depth + 1}
              filters={filters}
              languageLabels={languageLabels}
            />
          ))}
        </div>
      ) : null}
    </div>
  );
}

function StatusIdDot({ statusId }: { statusId: string }) {
  const statuses = useFindStatuses();
  const status = statuses.data?.items.find(item => item.id === statusId);
  return (
    <StatusDot
      color={status?.color}
      size="size-2.5"
      title={status?.title ?? statusId}
    />
  );
}

function BranchStatusSummary({
  statusCounts,
}: {
  statusCounts: Record<string, number>;
}) {
  const statuses = useFindStatuses();
  const entries = Object.entries(statusCounts).filter(([, count]) => count > 0);
  if (entries.length === 0) {
    return null;
  }

  const total = entries.reduce((sum, [, count]) => sum + count, 0);

  return (
    <span
      className={cn(
        'ml-auto flex items-center gap-1 text-xs text-muted-foreground',
      )}
    >
      {entries.map(([statusId, count]) => {
        const status = statuses.data?.items.find(item => item.id === statusId);
        return (
          <span
            key={statusId || 'none'}
            className="inline-flex items-center gap-0.5"
          >
            <StatusDot
              color={status?.color}
              size="size-2"
              title={`${status?.title ?? (statusId || 'unset')}: ${count}`}
            />
            <span>{count}</span>
          </span>
        );
      })}
      <span className="text-muted-foreground/70">({total})</span>
    </span>
  );
}
