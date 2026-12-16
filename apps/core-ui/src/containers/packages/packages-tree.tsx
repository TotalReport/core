import { PackagesTreeNodeRow } from '@/containers/packages/packages-tree-node.js';
import {
  type BehaviorsTreeUniqueness,
  TestEntityFiltersChrome,
} from '@/containers/list-filters/test-entity-filters.jsx';
import { useFindCodeLanguages } from '@/hooks/api/code-languages/use-find-code-languages.js';
import { useFindPackages } from '@/hooks/api/tests/use-find-packages.js';
import { appendAttrFilter } from '@/lib/attr.js';
import type { TestsUrlFilters } from '@/types/tests-url-params.js';

export type PackagesTreeFilters = TestsUrlFilters & {
  uniqueness: BehaviorsTreeUniqueness;
};

type PackagesTreeProps = {
  filters: PackagesTreeFilters;
  onFiltersChange: (next: PackagesTreeFilters) => void;
};

export function PackagesTree({ filters, onFiltersChange }: PackagesTreeProps) {
  const rootQuery = useFindPackages({ filters });
  const languagesQuery = useFindCodeLanguages();
  const languageLabels = new Map(
    (languagesQuery.data?.items ?? []).map(language => [
      language.id,
      language.label,
    ]),
  );

  const nodes = rootQuery.data?.status === 200 ? rootQuery.data.body.nodes : [];
  const onAttributeClick = (attribute: { key?: string; value: string }) =>
    onFiltersChange({
      ...filters,
      attr: appendAttrFilter(filters.attr, attribute),
    });

  return (
    <TestEntityFiltersChrome
      title="Packages"
      sheetDescription="Narrow packages by uniqueness, test case, name, launch, type, or attributes."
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
            Loading packages…
          </div>
        ) : null}
        {rootQuery.isError ||
        (rootQuery.data && rootQuery.data.status !== 200) ? (
          <div className="px-3 py-6 text-sm text-destructive">
            Failed to load packages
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
          <PackagesTreeNodeRow
            key={
              node.type === 'branch'
                ? `b:${node.language}:${node.codeRef}`
                : `t:${node.testId}`
            }
            node={node}
            depth={0}
            filters={filters}
            languageLabels={languageLabels}
            onAttributeClick={onAttributeClick}
          />
        ))}
      </div>
    </TestEntityFiltersChrome>
  );
}
