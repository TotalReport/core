import type {
  BehaviorsTreeUniqueness,
  TestUniqueness,
} from '@total-report/core-contract/tests';
import type { ReactNode } from 'react';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select.js';
import { useFindStatuses } from '@/hooks/api/statuses/use-find-statuses.js';
import { getDisplayNameForEntityType } from '@/lib/test-utils.js';
import type { TestsUrlFilters } from '@/types/tests-url-params.js';
import {
  type FilterOptionsSource,
  listFilterItems,
  staticOptions,
} from './filter-items.jsx';
import type { ListFilterItem } from './list-filter-types.js';
import { ListFiltersChrome } from './list-filters-chrome.jsx';

export type { BehaviorsTreeUniqueness, TestUniqueness };

const UNIQUENESS_LABELS: Record<TestUniqueness, string> = {
  none: 'No uniqueness',
  testCaseId: 'Unique test case ID',
  params: 'Unique params',
  overall: 'Unique overall',
};

const UNIQUENESS_HINTS: Record<TestUniqueness, string> = {
  none: 'Show every matching test entity.',
  testCaseId: 'One row per type and test case ID.',
  params: 'One row per type, test case ID, and parameters hash.',
  overall: 'Also include the external parameters hash.',
};

const useStatusOptions: FilterOptionsSource = () => {
  const statuses = useFindStatuses();
  return {
    options:
      statuses.data?.items.map(status => ({
        id: status.id,
        label: status.title,
        color: status.color,
      })) ?? [],
    isPending: statuses.isPending,
    isError: statuses.isError,
  };
};

export const useEntityTypeOptions = staticOptions(
  ['setup', 'test', 'teardown'].map(id => ({
    id,
    label: getDisplayNameForEntityType(id),
  })),
);

const items = listFilterItems<TestsUrlFilters>({ group: 'Test' });

/**
 * Launch filters narrow by the launch a test belongs to; test filters narrow
 * the tests themselves.
 */
const TEST_ENTITY_FILTERS: ListFilterItem<TestsUrlFilters>[] = [
  items.search({ field: 'name~cnt', placeholder: 'Search by test name…' }),
  items.launch({ field: 'launchId' }),
  items.attributes({
    field: 'launchAttr',
    entity: 'launch',
    label: 'Launch attributes',
    group: 'Launch',
  }),
  items.options({
    field: 'statusIds',
    label: 'Status',
    useOptions: useStatusOptions,
    emptyText: 'No statuses',
  }),
  items.options({
    field: 'entityTypes',
    label: 'Type',
    useOptions: useEntityTypeOptions,
  }),
  items.attributes({ field: 'attr', entity: 'test' }),
  items.text({
    field: 'issueId',
    label: 'Issue',
    placeholder: 'Issue id…',
    hint: 'Exact match on the issue id, the tracker key.',
  }),
  items.text({
    field: 'testCaseId',
    label: 'Correlation ID',
    placeholder: 'UUID correlation ID…',
    hint: 'Exact match on the test correlation ID (same logical test across launches).',
  }),
  items.text({
    field: 'parametersHash',
    label: 'Arguments hash',
    placeholder: 'Hash value…',
  }),
  items.text({
    field: 'externalParametersHash',
    label: 'External arguments hash',
    placeholder: 'Hash value…',
  }),
];

const WITHOUT_ISSUE = TEST_ENTITY_FILTERS.filter(item => item.id !== 'issueId');

const SAVED_FILTER = items.savedFilter({
  field: 'savedFilterId',
  type: 'tests',
});
const TESTS_PAGE_FILTERS: ListFilterItem<TestsUrlFilters>[] = [
  ...TEST_ENTITY_FILTERS,
  SAVED_FILTER,
];
const TESTS_PAGE_FILTERS_WITHOUT_ISSUE: ListFilterItem<TestsUrlFilters>[] = [
  ...WITHOUT_ISSUE,
  SAVED_FILTER,
];

type UniquenessControl = {
  value: TestUniqueness;
  onChange: (value: TestUniqueness) => void;
  /** When true, offer "No uniqueness" (tests list). Business tree omits it. */
  allowNone?: boolean;
};

type TestEntityFiltersChromeProps = {
  title: string;
  filters: TestsUrlFilters;
  onFiltersChange: (params: TestsUrlFilters) => void;
  uniqueness?: UniquenessControl;
  includeIssue?: boolean;
  includeSavedFilters?: boolean;
  children: ReactNode;
};

export function TestEntityFiltersChrome({
  title,
  filters,
  onFiltersChange,
  uniqueness,
  includeIssue = false,
  includeSavedFilters = false,
  children,
}: TestEntityFiltersChromeProps) {
  return (
    <ListFiltersChrome
      title={title}
      filters={filters}
      filterItems={
        includeSavedFilters
          ? includeIssue
            ? TESTS_PAGE_FILTERS
            : TESTS_PAGE_FILTERS_WITHOUT_ISSUE
          : includeIssue
            ? TEST_ENTITY_FILTERS
            : WITHOUT_ISSUE
      }
      onFiltersChange={onFiltersChange}
      extras={
        uniqueness ? (
          <UniquenessSelect
            value={uniqueness.value}
            allowNone={uniqueness.allowNone === true}
            onChange={uniqueness.onChange}
          />
        ) : undefined
      }
    >
      {children}
    </ListFiltersChrome>
  );
}

export function UniquenessSelect({
  value,
  allowNone,
  options = allowNone
    ? ['none', 'testCaseId', 'params', 'overall']
    : ['testCaseId', 'params', 'overall'],
  onChange,
}: {
  value: TestUniqueness;
  allowNone?: boolean;
  /** Overrides `allowNone`. */
  options?: TestUniqueness[];
  onChange: (value: TestUniqueness) => void;
}) {
  return (
    <Select
      value={value}
      onValueChange={next => onChange(next as TestUniqueness)}
    >
      <SelectTrigger
        size="sm"
        aria-label="Uniqueness"
        title={UNIQUENESS_HINTS[value]}
      >
        <SelectValue />
      </SelectTrigger>
      <SelectContent position="popper" align="end">
        {options.map(option => (
          <SelectItem
            key={option}
            value={option}
            title={UNIQUENESS_HINTS[option]}
          >
            {UNIQUENESS_LABELS[option]}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}
