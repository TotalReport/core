import type { DashboardWidget } from '@total-report/core-contract/client';
import Markdown from 'react-markdown';
import rehypeSanitize from 'rehype-sanitize';
import remarkGfm from 'remark-gfm';
import { EntityTypeSection } from '@/containers/test-statistics/entity-type-section.jsx';
import { attributesToAttrQuery } from '@/lib/attr.js';
import {
  DashboardVarResolveError,
  resolveDashboardConfig,
} from '@/lib/dashboard-var-resolver.js';
import { ENTITY_TYPES } from '@/lib/test-statistics-utils.js';

export function DashboardWidgetBody({
  widget,
  variables,
}: {
  widget: DashboardWidget;
  variables?: Record<string, unknown>;
}) {
  if (widget.calculationStatus === 'failed') {
    return (
      <p className="text-sm text-destructive">
        {widget.calculationError ?? 'Calculation failed.'}
      </p>
    );
  }

  if (widget.data === null || widget.data === undefined) {
    return (
      <p className="text-sm text-muted-foreground">
        No calculated data yet. Use Recalc to compute this widget.
      </p>
    );
  }

  switch (widget.typeId) {
    case 'text':
      return <TextWidgetRenderer data={widget.data} />;
    case 'unique-test-status-counts':
      return (
        <StatusCountsRenderer
          data={widget.data}
          config={widget.config}
          variables={variables ?? {}}
        />
      );
    default:
      return (
        <pre className="overflow-auto text-xs text-muted-foreground">
          {JSON.stringify(widget.data, null, 2)}
        </pre>
      );
  }
}

function TextWidgetRenderer({ data }: { data: unknown }) {
  const content =
    data !== null &&
    typeof data === 'object' &&
    !Array.isArray(data) &&
    typeof (data as { content?: unknown }).content === 'string'
      ? (data as { content: string }).content
      : '';

  if (content.trim().length === 0) {
    return <p className="text-sm text-muted-foreground">No content yet.</p>;
  }

  return (
    <div
      className={[
        'text-sm leading-relaxed break-words',
        '[&_h1]:mb-2 [&_h1]:text-base [&_h1]:font-semibold',
        '[&_h2]:mb-2 [&_h2]:text-sm [&_h2]:font-semibold',
        '[&_h3]:mb-1.5 [&_h3]:text-sm [&_h3]:font-medium',
        '[&_p]:mb-2 [&_p:last-child]:mb-0',
        '[&_ul]:mb-2 [&_ul]:list-disc [&_ul]:pl-5',
        '[&_ol]:mb-2 [&_ol]:list-decimal [&_ol]:pl-5',
        '[&_li]:my-0.5',
        '[&_a]:underline [&_a]:underline-offset-2',
        '[&_code]:rounded [&_code]:bg-muted [&_code]:px-1 [&_code]:py-0.5 [&_code]:text-xs',
        '[&_pre]:mb-2 [&_pre]:overflow-auto [&_pre]:rounded-md [&_pre]:bg-muted [&_pre]:p-2 [&_pre]:text-xs',
        '[&_blockquote]:my-2 [&_blockquote]:border-l-2 [&_blockquote]:border-border [&_blockquote]:pl-3 [&_blockquote]:text-muted-foreground',
        '[&_table]:mb-2 [&_table]:w-full [&_table]:border-collapse [&_table]:text-left',
        '[&_th]:border [&_th]:border-border [&_th]:px-2 [&_th]:py-1 [&_th]:font-medium',
        '[&_td]:border [&_td]:border-border [&_td]:px-2 [&_td]:py-1',
      ].join(' ')}
    >
      <Markdown remarkPlugins={[remarkGfm]} rehypePlugins={[rehypeSanitize]}>
        {content}
      </Markdown>
    </div>
  );
}

type StatusCountRow = {
  entityType: string;
  statusGroupId: string | null;
  statusId: string | null;
  count: number;
};

function statusCountRows(data: unknown): StatusCountRow[] {
  if (
    data !== null &&
    typeof data === 'object' &&
    !Array.isArray(data) &&
    Array.isArray((data as { counts?: unknown }).counts)
  ) {
    return (data as { counts: StatusCountRow[] }).counts;
  }
  if (Array.isArray(data)) {
    return data as StatusCountRow[];
  }
  return [];
}

type LinkFilters = {
  attributes: unknown;
  uniqueness: 'params' | 'overall';
};

const isRecord = (value: unknown): value is Record<string, unknown> =>
  value !== null && typeof value === 'object' && !Array.isArray(value);

const linkFiltersFromRecord = (
  record: Record<string, unknown>,
): LinkFilters => ({
  attributes: record.attributes ?? [],
  uniqueness: record.uniqueness === 'overall' ? 'overall' : 'params',
});

/**
 * Drill-down filters: prefer the already-resolved `attributes` / `uniqueness`
 * stored with the calculated data (`{ attributes, uniqueness, counts }`).
 * Fall back to resolving widget config with dashboard variables for legacy
 * array payloads.
 */
function resolvedLinkFilters(
  data: unknown,
  config: Record<string, unknown>,
  variables: Record<string, unknown>,
): LinkFilters {
  if (isRecord(data) && Array.isArray(data.counts)) {
    return linkFiltersFromRecord(data);
  }

  try {
    const resolved = resolveDashboardConfig(config, variables);
    if (isRecord(resolved)) {
      return linkFiltersFromRecord(resolved);
    }
  } catch (error) {
    if (!(error instanceof DashboardVarResolveError)) {
      throw error;
    }
  }

  return linkFiltersFromRecord(config);
}

function StatusCountsRenderer({
  data,
  config,
  variables,
}: {
  data: unknown;
  config: Record<string, unknown>;
  variables: Record<string, unknown>;
}) {
  const rows = statusCountRows(data);
  if (rows.length === 0) {
    return (
      <p className="text-sm text-muted-foreground">No matching tests found.</p>
    );
  }

  const filters = resolvedLinkFilters(data, config, variables);
  const attr = attributesToAttrQuery(filters.attributes);
  const uniqueness = filters.uniqueness;
  const structuredData = rows.reduce((acc, curr) => {
    if (
      curr.entityType !== 'test' &&
      curr.entityType !== 'beforeTest' &&
      curr.entityType !== 'afterTest'
    ) {
      return acc;
    }
    const groupMap =
      acc.get(curr.entityType) ||
      new Map<string | null, Map<string | null, number>>();
    const statusMap =
      groupMap.get(curr.statusGroupId) || new Map<string | null, number>();
    statusMap.set(curr.statusId, curr.count);
    groupMap.set(curr.statusGroupId, statusMap);
    acc.set(curr.entityType, groupMap);
    return acc;
  }, new Map<string, Map<string | null, Map<string | null, number>>>());

  return (
    <div className="border rounded-md">
      <ul className="divide-y">
        {ENTITY_TYPES.map(entityType => {
          const counts = structuredData.get(entityType);
          if (!counts) {
            return null;
          }
          return (
            <EntityTypeSection
              key={entityType}
              entityType={entityType}
              attr={attr}
              uniqueness={uniqueness}
              counts={counts}
            />
          );
        })}
      </ul>
    </div>
  );
}
