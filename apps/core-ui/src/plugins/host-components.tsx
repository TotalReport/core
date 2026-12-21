import type {
  PluginHostComponents,
  StatusCountsSectionProps,
} from '@total-report/widget-plugin-api';
import { EntityTypeSection } from '@/containers/test-statistics/entity-type-section.jsx';
import { attributesToAttrQuery } from '@/lib/attr.js';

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

/** Host building blocks exposed to plugins as `ctx.host.components`. */
export const hostComponents: PluginHostComponents = {
  StatusCountsSection,
};
