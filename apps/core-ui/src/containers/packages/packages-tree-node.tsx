import { Link } from '@modern-js/runtime/router';
import type { TestEntityType } from '@total-report/core-contract/client';
import type { BehaviorsTreeUniqueness } from '@total-report/core-contract/tests';
import { formatDistanceToNow } from 'date-fns';
import { ChevronDown, ChevronRight, FileText, Folder } from 'lucide-react';
import { useState } from 'react';
import { AttributeBadges } from '@/components/ui/attribute-badges.js';
import { StatusDot } from '@/containers/test-statistics/status-dot.js';
import { StatusPill } from '@/containers/test-status/test-status-pill.jsx';
import { useFindStatuses } from '@/hooks/api/statuses/use-find-statuses.js';
import {
  type PackagesTreeNode,
  useFindPackages,
} from '@/hooks/api/tests/use-find-packages.js';
import { getDisplayNameForEntityType } from '@/lib/test-utils.js';
import { cn } from '@/lib/utils.js';

type Filters = {
  uniqueness?: BehaviorsTreeUniqueness;
  'name~cnt'?: string;
  attr?: string[];
  launchId?: string;
  testCaseId?: string;
  entityTypes?: TestEntityType[];
  statusIds?: string[];
};

type AttributeClick = (attribute: { key?: string; value: string }) => void;

type PackagesTreeNodeRowProps = {
  node: PackagesTreeNode;
  depth: number;
  filters: Filters;
  languageLabels: ReadonlyMap<string, string>;
  onAttributeClick: AttributeClick;
};

export function PackagesTreeNodeRow({
  node,
  depth,
  filters,
  languageLabels,
  onAttributeClick,
}: PackagesTreeNodeRowProps) {
  if (node.type === 'test') {
    return (
      <div
        className="border-b border-border/60 px-3 py-2 text-sm hover:bg-muted/40"
        style={{ paddingLeft: 12 + depth * 16 }}
      >
        <div className="flex items-center gap-2">
          <span className="size-3.5 shrink-0" aria-hidden="true" />
          <FileText className="size-3.5 shrink-0 text-muted-foreground" />
          <Link
            to={`/tests/${node.testId}`}
            title={node.codeRef || node.name}
            className="min-w-0 flex-1 truncate font-medium text-foreground underline-offset-2 hover:underline"
          >
            {node.name}
          </Link>
          <TreeStartedAt startedTimestamp={node.startedTimestamp} />
        </div>
        <TreeMeta statusId={node.statusId} entityType={node.entityType} />
        <TreeAttributes
          attributes={node.attributes ?? []}
          onAttributeClick={onAttributeClick}
        />
      </div>
    );
  }

  return (
    <PackagesTreeBranchRow
      node={node}
      depth={depth}
      filters={filters}
      languageLabels={languageLabels}
      onAttributeClick={onAttributeClick}
    />
  );
}

function PackagesTreeBranchRow({
  node,
  depth,
  filters,
  languageLabels,
  onAttributeClick,
}: {
  node: Extract<PackagesTreeNode, { type: 'branch' }>;
  depth: number;
  filters: Filters;
  languageLabels: ReadonlyMap<string, string>;
  onAttributeClick: AttributeClick;
}) {
  const [expanded, setExpanded] = useState(false);
  const childrenQuery = useFindPackages({
    filters,
    language: node.language,
    codeRefPrefix: node.codeRef,
    enabled: expanded,
  });

  const children =
    childrenQuery.data?.status === 200 ? childrenQuery.data.body.nodes : [];
  const label =
    node.codeRef === ''
      ? (languageLabels.get(node.language) ?? node.name)
      : node.name;

  return (
    <div>
      <button
        type="button"
        className="flex w-full items-center gap-2 border-b border-border/60 px-3 py-2 text-left text-sm hover:bg-muted/40"
        style={{ paddingLeft: 12 + depth * 16 }}
        onClick={() => setExpanded(value => !value)}
        aria-expanded={expanded}
        title={node.codeRef || label}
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
            <PackagesTreeNodeRow
              key={
                child.type === 'branch'
                  ? `b:${child.language}:${child.codeRef}`
                  : `t:${child.testId}`
              }
              node={child}
              depth={depth + 1}
              filters={filters}
              languageLabels={languageLabels}
              onAttributeClick={onAttributeClick}
            />
          ))}
        </div>
      ) : null}
    </div>
  );
}

function TreeAttributes({
  attributes,
  onAttributeClick,
}: {
  attributes: { key?: string; value: string }[];
  onAttributeClick: AttributeClick;
}) {
  return (
    <AttributeBadges
      attributes={attributes}
      onAttributeClick={onAttributeClick}
      className="mt-1 flex flex-wrap gap-1 pl-[2.75rem]"
    />
  );
}

function TreeStartedAt({ startedTimestamp }: { startedTimestamp: string }) {
  return (
    <span className="shrink-0 text-xs tabular-nums text-muted-foreground">
      {formatDistanceToNow(new Date(startedTimestamp), { addSuffix: true })}
    </span>
  );
}

function TreeMeta({
  statusId,
  entityType,
}: {
  statusId?: string;
  entityType: string;
}) {
  const statuses = useFindStatuses();
  const title = statusId
    ? (statuses.data?.items.find(status => status.id === statusId)?.title ??
      statusId)
    : undefined;
  return (
    <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 pl-[2.75rem] text-xs text-muted-foreground">
      {statusId ? (
        <span className="inline-flex items-center gap-1.5 text-foreground/80">
          <StatusPill statusId={statusId} size="sm" />
          <span className="font-semibold">{title}</span>
        </span>
      ) : (
        <span>No status</span>
      )}
      <span>•</span>
      <span>{getDisplayNameForEntityType(entityType)}</span>
    </div>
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
