import { BehaviorsTreeNodeRow } from '@/containers/behaviors/behaviors-tree-node.js';
import {
  type BehaviorsTreeUniqueness,
  TestEntityFiltersChrome,
} from '@/containers/list-filters/test-entity-filters.jsx';
import { useFindBehaviors } from '@/hooks/api/tests/use-find-behaviors.js';
import { appendAttrFilter } from '@/lib/attr.js';
import type { TestsUrlFilters } from '@/types/tests-url-params.js';

export type BehaviorsTreeFilters = TestsUrlFilters & {
  uniqueness: BehaviorsTreeUniqueness;
};

type BehaviorsTreeProps = {
  filters: BehaviorsTreeFilters;
  onFiltersChange: (next: BehaviorsTreeFilters) => void;
};

export function BehaviorsTree({ filters, onFiltersChange }: BehaviorsTreeProps) {
  const rootQuery = useFindBehaviors({
    filters,
    behaviorPrefix: '',
  });

  const nodes = rootQuery.data?.status === 200 ? rootQuery.data.body.nodes : [];
  const onAttributeClick = (attribute: { key?: string; value: string }) =>
    onFiltersChange({
      ...filters,
      attr: appendAttrFilter(filters.attr, attribute),
    });

  return (
    <TestEntityFiltersChrome
      title="Behaviors"
      sheetDescription="Narrow behaviors by uniqueness, test case, name, launch, type, or attributes."
      filters={filters}
      onFiltersChange={next => onFiltersChange({ ...filters, ...next })}
      uniqueness={{
        value: filters.uniqueness,
        onChange: uniqueness =>
          onFiltersChange({
            ...filters,
            uniqueness: uniqueness === 'none' ? 'params' : uniqueness,
          }),
        allowNone: false,
        defaultValue: 'params',
      }}
    >
      <div className="min-h-0 flex-1 overflow-auto">
        {rootQuery.isPending ? (
          <div className="px-3 py-6 text-sm text-muted-foreground">
            Loading behaviors…
          </div>
        ) : null}
        {rootQuery.isError ||
        (rootQuery.data && rootQuery.data.status !== 200) ? (
          <div className="px-3 py-6 text-sm text-destructive">
            Failed to load behaviors
          </div>
        ) : null}
        {!rootQuery.isPending &&
        rootQuery.data?.status === 200 &&
        nodes.length === 0 ? (
          <div className="px-3 py-6 text-sm text-muted-foreground">
            No tests match these filters.
          </div>
        ) : null}
        {nodes.map(node => (
          <BehaviorsTreeNodeRow
            key={
              node.type === 'branch'
                ? `b:${node.behavior}`
                : `t:${node.testId}`
            }
            node={node}
            depth={0}
            filters={filters}
            onAttributeClick={onAttributeClick}
          />
        ))}
      </div>
    </TestEntityFiltersChrome>
  );
}
