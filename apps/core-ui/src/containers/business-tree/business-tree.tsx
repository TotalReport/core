import { BusinessTreeNodeRow } from '@/containers/business-tree/business-tree-node.js';
import {
  type BusinessTreeUniqueness,
  TestEntityFiltersChrome,
} from '@/containers/list-filters/test-entity-filters.jsx';
import { useFindBusinessTree } from '@/hooks/api/tests/use-find-business-tree.js';
import { appendAttrFilter } from '@/lib/attr.js';
import type { TestsUrlFilters } from '@/types/tests-url-params.js';

export type BusinessTreeFilters = TestsUrlFilters & {
  uniqueness: BusinessTreeUniqueness;
};

type BusinessTreeProps = {
  filters: BusinessTreeFilters;
  onFiltersChange: (next: BusinessTreeFilters) => void;
};

export function BusinessTree({ filters, onFiltersChange }: BusinessTreeProps) {
  const rootQuery = useFindBusinessTree({
    filters,
    businessPathPrefix: '',
  });

  const nodes = rootQuery.data?.status === 200 ? rootQuery.data.body.nodes : [];
  const onAttributeClick = (attribute: { key?: string; value: string }) =>
    onFiltersChange({
      ...filters,
      attr: appendAttrFilter(filters.attr, attribute),
    });

  return (
    <TestEntityFiltersChrome
      title="Business"
      sheetDescription="Narrow the business tree by uniqueness, correlation, title, launch, type, or attributes."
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
            Loading business tree…
          </div>
        ) : null}
        {rootQuery.isError ||
        (rootQuery.data && rootQuery.data.status !== 200) ? (
          <div className="px-3 py-6 text-sm text-destructive">
            Failed to load business tree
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
          <BusinessTreeNodeRow
            key={
              node.type === 'branch'
                ? `b:${node.businessPath}`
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
