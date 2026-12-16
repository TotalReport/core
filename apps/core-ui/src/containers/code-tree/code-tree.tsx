import { CodeTreeNodeRow } from '@/containers/code-tree/code-tree-node.js';
import {
  type BusinessTreeUniqueness,
  TestEntityFiltersChrome,
} from '@/containers/list-filters/test-entity-filters.jsx';
import { useFindCodeLanguages } from '@/hooks/api/code-languages/use-find-code-languages.js';
import { useFindCodeTree } from '@/hooks/api/tests/use-find-code-tree.js';
import { appendAttrFilter } from '@/lib/attr.js';
import type { TestsUrlFilters } from '@/types/tests-url-params.js';

export type CodeTreeFilters = TestsUrlFilters & {
  uniqueness: BusinessTreeUniqueness;
};

type CodeTreeProps = {
  filters: CodeTreeFilters;
  onFiltersChange: (next: CodeTreeFilters) => void;
};

export function CodeTree({ filters, onFiltersChange }: CodeTreeProps) {
  const rootQuery = useFindCodeTree({ filters });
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
      title="Code"
      sheetDescription="Narrow the code tree by uniqueness, correlation, title, launch, type, or attributes."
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
            Loading code tree…
          </div>
        ) : null}
        {rootQuery.isError ||
        (rootQuery.data && rootQuery.data.status !== 200) ? (
          <div className="px-3 py-6 text-sm text-destructive">
            Failed to load code tree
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
          <CodeTreeNodeRow
            key={
              node.type === 'branch'
                ? `b:${node.codeLanguage}:${node.codePath}`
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
