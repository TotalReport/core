import { TestEntityFiltersChrome } from "@/containers/list-filters/test-entity-filters.jsx";
import { TestsUrlFilters } from "@/types/tests-url-params.js";
import { TestsList } from "./tests-list.jsx";

export const TestsListBlock: React.FC<TestsListBlockProps> = ({
  pagination: { page, pageSize, setPage, setPageSize },
  selection: { selectedId: selectedTestId, onSelect: onTestClick },
  filters,
  onFiltersChange,
}) => {
  return (
    <TestEntityFiltersChrome
      title="Tests"
      sheetDescription="Narrow the tests list by title, launch, type, or attributes."
      filters={filters}
      onFiltersChange={onFiltersChange}
    >
      <TestsList
        pagination={{ page, pageSize, setPage, setPageSize }}
        filters={filters}
        selection={{
          selectedId: selectedTestId ?? undefined,
          onSelect: onTestClick,
        }}
      />
    </TestEntityFiltersChrome>
  );
};

export type SelectedTest = {
  id: string;
  type: "test" | "beforeTest" | "afterTest";
};

interface TestsListBlockProps {
  pagination: {
    page: number;
    pageSize: number;
    setPage: (page: number) => void;
    setPageSize: (pageSize: number) => void;
  };
  filters: TestsUrlFilters;
  onFiltersChange: (params: TestsUrlFilters) => void;
  selection: {
    selectedId: string | null;
    onSelect: (testId: SelectedTest) => void;
  };
}

export default TestsListBlock;
