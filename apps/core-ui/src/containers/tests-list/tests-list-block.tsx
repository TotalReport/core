import {
  TestEntityFiltersChrome,
  type TestUniqueness,
} from '@/containers/list-filters/test-entity-filters.jsx';
import { appendAttrFilter } from '@/lib/attr.js';
import type { TestsUrlFilters } from '@/types/tests-url-params.js';
import { TestsList } from './tests-list.jsx';

export type TestsListFilters = TestsUrlFilters & {
  uniqueness: TestUniqueness;
};

export const TestsListBlock: React.FC<TestsListBlockProps> = ({
  pagination: { page, pageSize, setPage, setPageSize },
  selection: { selectedId: selectedTestId, onSelect: onTestClick },
  filters,
  onFiltersChange,
}) => {
  return (
    <TestEntityFiltersChrome
      title="Tests"
      sheetDescription="Narrow the tests list by uniqueness, correlation, title, launch, issue, type, or attributes."
      includeIssue
      filters={filters}
      onFiltersChange={next => onFiltersChange({ ...filters, ...next })}
      uniqueness={{
        value: filters.uniqueness,
        onChange: uniqueness => onFiltersChange({ ...filters, uniqueness }),
        allowNone: true,
        defaultValue: 'none',
      }}
    >
      <TestsList
        pagination={{ page, pageSize, setPage, setPageSize }}
        filters={filters}
        selection={{
          selectedId: selectedTestId ?? undefined,
          onSelect: onTestClick,
        }}
        onAttributeClick={attribute =>
          onFiltersChange({
            ...filters,
            attr: appendAttrFilter(filters.attr, attribute),
          })
        }
      />
    </TestEntityFiltersChrome>
  );
};

export type SelectedTest = {
  id: string;
  type: 'test' | 'beforeTest' | 'afterTest';
};

interface TestsListBlockProps {
  pagination: {
    page: number;
    pageSize: number;
    setPage: (page: number) => void;
    setPageSize: (pageSize: number) => void;
  };
  filters: TestsListFilters;
  onFiltersChange: (params: TestsListFilters) => void;
  selection: {
    selectedId: string | null;
    onSelect: (testId: SelectedTest) => void;
  };
}

export default TestsListBlock;
