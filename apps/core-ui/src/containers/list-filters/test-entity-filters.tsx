import type {
  BehaviorsTreeUniqueness,
  TestUniqueness,
} from '@total-report/core-contract/tests';
import { Check, Search } from 'lucide-react';
import { type ReactNode, useState } from 'react';
import { Input } from '@/components/ui/input.js';
import {
  AttributesFilterEditor,
  TitleContainsFilterEditor,
} from '@/containers/list-filters/common-filter-editors.jsx';
import { FilterEditorShell } from '@/containers/list-filters/filter-editor-shell.jsx';
import { FilterSummaryCard } from '@/containers/list-filters/filter-summary-card.jsx';
import type { ListFilterItem } from '@/containers/list-filters/list-filter-types.js';
import { ListFiltersChrome } from '@/containers/list-filters/list-filters-chrome.jsx';
import { useFindLaunch } from '@/hooks/api/launches/use-find-launch.js';
import { useFindLaunches } from '@/hooks/api/launches/use-find-launches.js';
import type { TestsUrlFilters } from '@/types/tests-url-params.js';

export type { BehaviorsTreeUniqueness, TestUniqueness };

const UNIQUENESS_LABELS: Record<TestUniqueness, string> = {
  none: 'No uniqueness',
  params: 'Unique params',
  overall: 'Unique overall',
};

const ENTITY_TYPE_OPTIONS: {
  id: 'beforeTest' | 'test' | 'afterTest';
  label: string;
}[] = [
  { id: 'beforeTest', label: 'Before Test' },
  { id: 'test', label: 'Test' },
  { id: 'afterTest', label: 'After Test' },
];

const TEST_ENTITY_FILTERS: ListFilterItem<TestsUrlFilters>[] = [
  {
    id: 'title',
    isFilterActive: urlParams =>
      urlParams?.['name~cnt'] !== undefined && urlParams?.['name~cnt'] !== '',
    chipLabel: filters => `Name: ${filters['name~cnt']}`,
    clear: filters => ({ ...filters, 'name~cnt': undefined }),
    view: (value, open) => (
      <FilterSummaryCard
        label="Name"
        value={value?.['name~cnt']}
        placeholder="Filter tests by name"
        onClick={open}
      />
    ),
    editor: (value, apply, close) => (
      <TitleContainsFilterEditor value={value} apply={apply} close={close} />
    ),
  },
  {
    id: 'launch',
    isFilterActive: urlParams =>
      urlParams?.launchId !== undefined && urlParams?.launchId !== null,
    chipLabel: filters => `Launch: ${filters.launchId}`,
    clear: filters => ({ ...filters, launchId: undefined }),
    view: (value, open) => <LaunchFilterView open={open} value={value} />,
    editor: (value, apply, close) => (
      <LaunchFilterEditor value={value} apply={apply} close={close} />
    ),
  },
  {
    id: 'issue',
    isFilterActive: urlParams =>
      urlParams?.issueId !== undefined && urlParams.issueId !== '',
    chipLabel: filters => `Issue: ${filters.issueId}`,
    clear: filters => ({ ...filters, issueId: undefined }),
    view: (value, open) => (
      <FilterSummaryCard
        label="Issue"
        value={value?.issueId}
        placeholder="Filter tests by issue"
        onClick={open}
      />
    ),
    editor: (value, apply, close) => (
      <IssueFilterEditor value={value} apply={apply} close={close} />
    ),
  },
  {
    id: 'testCaseId',
    isFilterActive: urlParams =>
      urlParams?.testCaseId !== undefined && urlParams?.testCaseId !== '',
    chipLabel: filters => `Correlation: ${filters.testCaseId}`,
    clear: filters => ({ ...filters, testCaseId: undefined }),
    view: (value, open) => (
      <FilterSummaryCard
        label="Correlation ID"
        value={value?.testCaseId}
        placeholder="Filter tests by correlation ID"
        onClick={open}
      />
    ),
    editor: (value, apply, close) => (
      <CorrelationIdFilterEditor value={value} apply={apply} close={close} />
    ),
  },
  {
    id: 'parametersHash',
    isFilterActive: urlParams =>
      urlParams?.parametersHash !== undefined && urlParams?.parametersHash !== '',
    chipLabel: filters => `Args hash: ${filters.parametersHash}`,
    clear: filters => ({ ...filters, parametersHash: undefined }),
    view: (value, open) => (
      <FilterSummaryCard
        label="Arguments hash"
        value={value?.parametersHash}
        placeholder="Filter tests by arguments hash"
        onClick={open}
      />
    ),
    editor: (value, apply, close) => (
      <HashFilterEditor
        title="Arguments hash"
        field="parametersHash"
        value={value}
        apply={apply}
        close={close}
      />
    ),
  },
  {
    id: 'externalParametersHash',
    isFilterActive: urlParams =>
      urlParams?.externalParametersHash !== undefined &&
      urlParams?.externalParametersHash !== '',
    chipLabel: filters => `Ext. hash: ${filters.externalParametersHash}`,
    clear: filters => ({ ...filters, externalParametersHash: undefined }),
    view: (value, open) => (
      <FilterSummaryCard
        label="External arguments hash"
        value={value?.externalParametersHash}
        placeholder="Filter tests by external arguments hash"
        onClick={open}
      />
    ),
    editor: (value, apply, close) => (
      <HashFilterEditor
        title="External arguments hash"
        field="externalParametersHash"
        value={value}
        apply={apply}
        close={close}
      />
    ),
  },
  {
    id: 'entityTypes',
    isFilterActive: urlParams =>
      urlParams?.entityTypes !== undefined &&
      urlParams?.entityTypes?.length > 0,
    chipLabel: filters =>
      `Types: ${filters.entityTypes
        ?.map(t => ENTITY_TYPE_OPTIONS.find(o => o.id === t)?.label ?? t)
        .join(', ')}`,
    clear: filters => ({ ...filters, entityTypes: undefined }),
    view: (value, open) => (
      <FilterSummaryCard
        label="Entity types"
        value={
          value?.entityTypes && value.entityTypes.length > 0
            ? value.entityTypes
                .map(t => ENTITY_TYPE_OPTIONS.find(o => o.id === t)?.label ?? t)
                .join(', ')
            : undefined
        }
        placeholder="Filter tests by entity type"
        onClick={open}
      />
    ),
    editor: (value, apply, close) => (
      <EntityTypesFilterEditor value={value} apply={apply} close={close} />
    ),
  },
  {
    id: 'attributes',
    isFilterActive: urlParams =>
      urlParams?.attr !== undefined && urlParams.attr.length > 0,
    chipLabel: filters => `Attrs: ${filters.attr?.join(', ')}`,
    clear: filters => ({ ...filters, attr: undefined }),
    view: (value, open) => (
      <FilterSummaryCard
        label="Attributes"
        value={value?.attr?.join(', ')}
        placeholder="Filter tests by key=value"
        onClick={open}
      />
    ),
    editor: (value, apply, close) => (
      <AttributesFilterEditor value={value} apply={apply} close={close} />
    ),
  },
  {
    id: 'statusIds',
    isFilterActive: urlParams =>
      urlParams?.statusIds !== undefined && urlParams.statusIds.length > 0,
    chipLabel: filters => `Statuses: ${filters.statusIds?.join(', ')}`,
    clear: filters => ({ ...filters, statusIds: undefined }),
    view: (value, open) => (
      <FilterSummaryCard
        label="Statuses"
        value={
          value?.statusIds && value.statusIds.length > 0
            ? value.statusIds.join(', ')
            : undefined
        }
        placeholder="Filter tests by status"
        onClick={open}
      />
    ),
    editor: (value, apply, close) => (
      <StatusIdsFilterEditor value={value} apply={apply} close={close} />
    ),
  },
];

type UniquenessControl = {
  value: TestUniqueness;
  onChange: (value: TestUniqueness) => void;
  /** When true, offer "No uniqueness" (tests list). Business tree omits it. */
  allowNone?: boolean;
  /** Value used when clearing the chip / Clear in editor. */
  defaultValue?: TestUniqueness;
};

type TestEntityFiltersChromeProps = {
  title: string;
  sheetDescription: string;
  filters: TestsUrlFilters;
  onFiltersChange: (params: TestsUrlFilters) => void;
  uniqueness?: UniquenessControl;
  includeIssue?: boolean;
  children: ReactNode;
};

export function TestEntityFiltersChrome({
  title,
  sheetDescription,
  filters,
  onFiltersChange,
  uniqueness,
  includeIssue = false,
  children,
}: TestEntityFiltersChromeProps) {
  const filterItems = includeIssue
    ? TEST_ENTITY_FILTERS
    : TEST_ENTITY_FILTERS.filter(item => item.id !== 'issue');
  const uniquenessDefault =
    uniqueness?.defaultValue ?? (uniqueness?.allowNone ? 'none' : 'params');
  const uniquenessChipVisible =
    uniqueness !== undefined && uniqueness.value !== uniquenessDefault;

  return (
    <ListFiltersChrome
      title={title}
      sheetDescription={sheetDescription}
      filters={filters}
      filterItems={filterItems}
      onFiltersChange={onFiltersChange}
      extraChips={
        uniquenessChipVisible && uniqueness
          ? [
              {
                key: 'uniqueness',
                label: UNIQUENESS_LABELS[uniqueness.value],
                clear: () => uniqueness.onChange(uniquenessDefault),
              },
            ]
          : undefined
      }
      renderSheetLeading={
        uniqueness
          ? ({ openFilter, setOpenFilter }) =>
              openFilter === 'uniqueness' ? (
                <UniquenessFilterEditor
                  value={uniqueness.value}
                  allowNone={uniqueness.allowNone === true}
                  defaultValue={uniquenessDefault}
                  apply={v => {
                    uniqueness.onChange(v);
                    setOpenFilter(null);
                  }}
                  close={() => setOpenFilter(null)}
                />
              ) : (
                <FilterSummaryCard
                  label="Uniqueness"
                  value={UNIQUENESS_LABELS[uniqueness.value]}
                  placeholder={UNIQUENESS_LABELS[uniquenessDefault]}
                  onClick={() => setOpenFilter('uniqueness')}
                />
              )
          : undefined
      }
    >
      {children}
    </ListFiltersChrome>
  );
}

function UniquenessFilterEditor({
  value,
  apply,
  close,
  allowNone,
  defaultValue,
}: {
  value: TestUniqueness;
  apply: (v: TestUniqueness) => void;
  close: () => void;
  allowNone: boolean;
  defaultValue: TestUniqueness;
}) {
  const [selected, setSelected] = useState<TestUniqueness>(value);

  return (
    <FilterEditorShell
      title="Uniqueness"
      onClose={close}
      onClear={() => setSelected(defaultValue)}
      onApply={() => apply(selected)}
    >
      <div className="space-y-2">
        {allowNone ? (
          <label className="flex items-start gap-2">
            <input
              type="radio"
              name="uniqueness"
              checked={selected === 'none'}
              onChange={() => setSelected('none')}
              className="mt-1"
            />
            <span>
              <span className="block text-sm font-medium">No uniqueness</span>
              <span className="block text-xs text-muted-foreground">
                Show every matching test entity.
              </span>
            </span>
          </label>
        ) : null}
        <label className="flex items-start gap-2">
          <input
            type="radio"
            name="uniqueness"
            checked={selected === 'params'}
            onChange={() => setSelected('params')}
            className="mt-1"
          />
          <span>
            <span className="block text-sm font-medium">Unique params</span>
            <span className="block text-xs text-muted-foreground">
              One row per correlation ID + arguments hash
              {allowNone ? '' : ' (default)'}.
            </span>
          </span>
        </label>
        <label className="flex items-start gap-2">
          <input
            type="radio"
            name="uniqueness"
            checked={selected === 'overall'}
            onChange={() => setSelected('overall')}
            className="mt-1"
          />
          <span>
            <span className="block text-sm font-medium">Unique overall</span>
            <span className="block text-xs text-muted-foreground">
              Also include external arguments hash.
            </span>
          </span>
        </label>
      </div>
    </FilterEditorShell>
  );
}

function LaunchFilterView({
  open,
  value,
}: {
  open: () => void;
  value: TestsUrlFilters;
}) {
  const launchId = value?.launchId;
  const launchQuery = useFindLaunch({
    filters: { id: launchId ?? '' },
    enabled: launchId !== undefined && launchId !== null,
  });

  const summaryValue =
    launchId == null
      ? undefined
      : launchQuery.data?.body?.name || `Launch #${launchId}`;

  return (
    <FilterSummaryCard
      label="Launch"
      value={summaryValue}
      placeholder="Filter tests by launch"
      onClick={open}
    />
  );
}

function IssueFilterEditor({
  value,
  apply,
  close,
}: {
  value: TestsUrlFilters;
  apply: (v: TestsUrlFilters) => void;
  close: () => void;
}) {
  const [filterValue, setFilterValue] = useState<string>(value?.issueId ?? '');

  return (
    <FilterEditorShell
      title="Issue"
      onClose={close}
      onClear={() => setFilterValue('')}
      onApply={() =>
        apply({
          ...value,
          issueId: filterValue.trim() || undefined,
        })
      }
    >
      <Input
        type="text"
        placeholder="Issue id…"
        value={filterValue}
        onChange={e => setFilterValue(e.target.value)}
      />
      <p className="text-xs text-muted-foreground">
        Exact match on the issue id, the tracker key.
      </p>
    </FilterEditorShell>
  );
}

function CorrelationIdFilterEditor({
  value,
  apply,
  close,
}: {
  value: TestsUrlFilters;
  apply: (v: TestsUrlFilters) => void;
  close: () => void;
}) {
  const [filterValue, setFilterValue] = useState<string>(
    value?.testCaseId ?? '',
  );

  return (
    <FilterEditorShell
      title="Correlation ID"
      onClose={close}
      onClear={() => setFilterValue('')}
      onApply={() =>
        apply({
          ...value,
          testCaseId: filterValue.trim() || undefined,
        })
      }
    >
      <Input
        type="text"
        placeholder="UUID correlation ID…"
        value={filterValue}
        onChange={e => setFilterValue(e.target.value)}
      />
      <p className="text-xs text-muted-foreground">
        Exact match on the test correlation ID (same logical test across
        launches).
      </p>
    </FilterEditorShell>
  );
}

function HashFilterEditor({
  title,
  field,
  value,
  apply,
  close,
}: {
  title: string;
  field: 'parametersHash' | 'externalParametersHash';
  value: TestsUrlFilters;
  apply: (v: TestsUrlFilters) => void;
  close: () => void;
}) {
  const [filterValue, setFilterValue] = useState<string>(value?.[field] ?? '');

  return (
    <FilterEditorShell
      title={title}
      onClose={close}
      onClear={() => setFilterValue('')}
      onApply={() =>
        apply({
          ...value,
          [field]: filterValue.trim() || undefined,
        })
      }
    >
      <Input
        type="text"
        placeholder="Hash value…"
        value={filterValue}
        onChange={e => setFilterValue(e.target.value)}
      />
    </FilterEditorShell>
  );
}

function LaunchFilterEditor({
  value,
  apply,
  close,
}: {
  value: TestsUrlFilters;
  apply: (v: TestsUrlFilters) => void;
  close: () => void;
}) {
  const [selectedLaunch, setSelectedLaunch] = useState<
    { id: string; title: string } | undefined
  >(value?.launchId ? { id: value.launchId, title: '' } : undefined);
  const [searchTerm, setSearchTerm] = useState('');

  const launchesQuery = useFindLaunches({
    pagination: { offset: 0, limit: 50 },
    filters: { titleContains: searchTerm || undefined },
  });

  return (
    <FilterEditorShell
      title="Launch"
      onClose={close}
      onClear={() => setSelectedLaunch(undefined)}
      onApply={() =>
        apply({
          ...value,
          launchId: selectedLaunch?.id,
        })
      }
    >
      <div className="relative">
        <Search className="absolute left-2 top-2.5 h-4 w-4 text-muted-foreground" />
        <Input
          placeholder="Search launches..."
          value={searchTerm}
          onChange={e => setSearchTerm(e.target.value)}
          className="pl-8"
        />
      </div>

      <div className="mt-3 max-h-60 space-y-2 overflow-y-auto">
        {launchesQuery.isPending && (
          <div className="py-4 text-center text-sm text-muted-foreground">
            Loading launches...
          </div>
        )}

        {launchesQuery.isError && (
          <div className="py-4 text-center text-sm text-destructive">
            Error loading launches
          </div>
        )}

        {launchesQuery.data?.body.items.map(launch => (
          <button
            type="button"
            key={launch.id}
            className={`w-full text-left cursor-pointer rounded-md border p-3 transition-colors ${
              selectedLaunch?.id === launch.id
                ? 'border-primary bg-accent/30'
                : 'hover:bg-accent'
            }`}
            onClick={() =>
              setSelectedLaunch({ id: launch.id, title: launch.name })
            }
          >
            <div className="flex items-center justify-between">
              <p className="truncate text-sm font-medium">{launch.name}</p>
              {selectedLaunch?.id === launch.id && (
                <Check className="h-4 w-4 text-primary" />
              )}
            </div>
          </button>
        ))}

        {launchesQuery.data?.body.items.length === 0 &&
          !launchesQuery.isPending && (
            <div className="py-4 text-center text-sm text-muted-foreground">
              No launches found
            </div>
          )}
      </div>
    </FilterEditorShell>
  );
}

function EntityTypesFilterEditor({
  value,
  apply,
  close,
}: {
  value: TestsUrlFilters;
  apply: (v: TestsUrlFilters) => void;
  close: () => void;
}) {
  const [selected, setSelected] = useState<
    ('beforeTest' | 'test' | 'afterTest')[]
  >(value?.entityTypes ? value.entityTypes : []);

  const toggle = (t: 'beforeTest' | 'test' | 'afterTest') => {
    setSelected(s => (s.includes(t) ? s.filter(x => x !== t) : [...s, t]));
  };

  return (
    <FilterEditorShell
      title="Entity types"
      onClose={close}
      onClear={() => setSelected([])}
      onApply={() =>
        apply({
          ...value,
          entityTypes: selected.length > 0 ? selected : undefined,
        })
      }
    >
      <div className="space-y-2">
        {ENTITY_TYPE_OPTIONS.map(option => (
          <label key={option.id} className="flex items-center gap-2">
            <input
              type="checkbox"
              checked={selected.includes(option.id)}
              onChange={() => toggle(option.id)}
            />
            <span className="text-sm">{option.label}</span>
          </label>
        ))}
      </div>
    </FilterEditorShell>
  );
}

function StatusIdsFilterEditor({
  value,
  apply,
  close,
}: {
  value: TestsUrlFilters;
  apply: (v: TestsUrlFilters) => void;
  close: () => void;
}) {
  const [filterValue, setFilterValue] = useState<string>(
    value?.statusIds?.join(', ') ?? '',
  );

  return (
    <FilterEditorShell
      title="Statuses"
      onClose={close}
      onClear={() => setFilterValue('')}
      onApply={() => {
        const statusIds = filterValue
          .split(',')
          .map(id => id.trim())
          .filter(id => id.length > 0);
        apply({
          ...value,
          statusIds: statusIds.length > 0 ? statusIds : undefined,
        });
      }}
    >
      <Input
        placeholder="PS, FL, PW"
        value={filterValue}
        onChange={e => setFilterValue(e.target.value)}
      />
      <p className="text-xs text-muted-foreground">
        Comma-separated status IDs (set automatically from launch statistics
        links).
      </p>
    </FilterEditorShell>
  );
}
