import type {
  EntityType,
  PluginHostComponents,
  StatusCountsSectionProps,
  TestFilterBarProps,
} from '@total-report/widget-plugin-api';
import { FilterBar } from '@/containers/list-filters/filter-bar.jsx';
import { listFilterItems } from '@/containers/list-filters/filter-items.jsx';
import {
  UniquenessSelect,
  useEntityTypeOptions,
} from '@/containers/list-filters/test-entity-filters.jsx';
import { EntityTypeSection } from '@/containers/test-statistics/entity-type-section.jsx';
import { attributesToAttrQuery, parseAttributeLabel } from '@/lib/attr.js';

function StatusCountsSection({
  entityType,
  counts,
  filter,
}: StatusCountsSectionProps) {
  const byGroup = new Map<string | null, Map<string | null, number>>();
  for (const row of counts) {
    if (row.entityType !== entityType) {
      continue;
    }
    const statuses = byGroup.get(row.statusGroupId) ?? new Map();
    statuses.set(row.statusId, row.count);
    byGroup.set(row.statusGroupId, statuses);
  }
  return (
    <EntityTypeSection
      entityType={entityType}
      launchId={filter?.launchId}
      attr={attributesToAttrQuery(filter?.attributes ?? [])}
      uniqueness={filter?.uniqueness}
      counts={byGroup}
    />
  );
}

type TestBarFilters = { entityTypes?: EntityType[]; attr?: string[] };

const testBarItems = listFilterItems<TestBarFilters>({ group: 'Test' });
const TEST_BAR_ITEMS = [
  testBarItems.options({
    field: 'entityTypes',
    label: 'Type',
    useOptions: useEntityTypeOptions,
  }),
  testBarItems.attributes({ field: 'attr', entity: 'test' }),
];

function TestFilterBar({
  value,
  onChange,
  uniquenessOptions,
}: TestFilterBarProps) {
  const filters: TestBarFilters = {
    entityTypes: value.entityTypes,
    attr: attributesToAttrQuery(value.attributes),
  };
  return (
    <FilterBar
      filters={filters}
      filterItems={TEST_BAR_ITEMS}
      onFiltersChange={next =>
        onChange({
          ...value,
          entityTypes: next.entityTypes,
          attributes: next.attr?.map(parseAttributeLabel),
        })
      }
      extras={
        uniquenessOptions !== undefined && uniquenessOptions.length > 0 ? (
          <UniquenessSelect
            value={value.uniqueness ?? uniquenessOptions[0]}
            options={uniquenessOptions}
            onChange={next => onChange({ ...value, uniqueness: next })}
          />
        ) : undefined
      }
    />
  );
}

/** Host building blocks exposed to plugins as `ctx.host.components`. */
export const hostComponents: PluginHostComponents = {
  StatusCountsSection,
  TestFilterBar,
};
