import { ChevronDown, ChevronRight } from 'lucide-react';
import { useState } from 'react';
import { buildTestsFilterPath } from '@/lib/test-statistics-utils.js';
import { StatusGroupCountSummary } from './status-group-count-summary.jsx';
import { StatusGroupDetail } from './status-group-detail.jsx';
import { TestsFilterLinkButton } from './tests-filter-link-button.jsx';

export type EntityTypeSectionProps = {
  /**
   * The type of entity (test, beforeTest, or afterTest)
   */
  entityType: 'test' | 'beforeTest' | 'afterTest';
  launchId?: string;
  attr?: string[];
  uniqueness?: 'params' | 'overall';
  /**
   * Map of status group IDs to maps of status IDs to their counts.
   */
  counts: Map<string | null, Map<string | null, number>>;
};

export const EntityTypeSection = ({
  entityType,
  launchId,
  attr,
  uniqueness,
  counts,
}: EntityTypeSectionProps) => {
  const [isExpanded, setIsExpanded] = useState(false);

  const displayName = ENTITY_TYPE_LABELS[entityType];
  const entityHref = buildTestsFilterPath({
    launchId,
    entityType,
    attr,
    uniqueness,
  });

  return (
    <div className="p-3">
      <div className="flex items-center justify-between">
        <div className="flex items-center">
          <button
            type="button"
            className="flex items-center cursor-pointer"
            onClick={() => setIsExpanded(!isExpanded)}
          >
            <ExpandableChevron isExpanded={isExpanded} />
            <span className="font-medium">{displayName}</span>
          </button>
          {entityHref != null && (
            <TestsFilterLinkButton
              href={entityHref}
              label={`View all ${displayName.toLowerCase()}`}
            />
          )}
        </div>
        <div className="flex items-center gap-2">
          {Array.from(counts.entries()).map(([groupId, groupData]) => (
            <StatusGroupCountSummary
              key={`${entityType}-group-${groupId}`}
              groupId={groupId}
              count={
                groupData.size === 0
                  ? 0
                  : Array.from(groupData.values()).reduce((a, b) => a + b, 0)
              }
              launchId={launchId}
              attr={attr}
              uniqueness={uniqueness}
              entityType={entityType}
              statusIds={Array.from(groupData.keys())}
            />
          ))}
        </div>
      </div>

      {isExpanded && counts.size > 0 && (
        <div className="mt-2 pl-6">
          <ul className="space-y-2">
            {Array.from(counts.entries()).map(([groupId, groupCounts]) => (
              <li key={`${entityType}-${groupId}`}>
                <StatusGroupDetail
                  groupId={groupId}
                  counts={groupCounts}
                  launchId={launchId}
                  attr={attr}
                  uniqueness={uniqueness}
                  entityType={entityType}
                />
              </li>
            ))}
          </ul>
        </div>
      )}

      {isExpanded && counts.size === 0 && (
        <div className="mt-2 pl-6">
          <p className="text-sm text-muted-foreground">
            No {displayName.toLowerCase()} data
          </p>
        </div>
      )}
    </div>
  );
};

const ExpandableChevron = ({ isExpanded }: { isExpanded: boolean }) => {
  return isExpanded ? (
    <ChevronDown className="h-4 w-4 mr-1" />
  ) : (
    <ChevronRight className="h-4 w-4 mr-1" />
  );
};

const ENTITY_TYPE_LABELS = {
  test: 'Tests',
  beforeTest: 'Before Tests',
  afterTest: 'After Tests',
} as const;
