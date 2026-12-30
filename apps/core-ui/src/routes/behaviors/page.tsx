import type { TestEntityType } from '@total-report/core-contract/client';
import { BehaviorsTree } from '@/containers/behaviors/behaviors-tree.jsx';
import type { BehaviorsTreeUniqueness } from '@/containers/list-filters/test-entity-filters.jsx';
import { useUrlParams } from '@/hooks/url/use-url-params.jsx';
import { fromAttrQuery, toAttrQuery } from '@/lib/attr.js';

export const title = 'Business - Total Report';

type BusinessUrlParams = {
  uniqueness?: string;
  'name~cnt'?: string;
  attr?: string;
  launchAttr?: string;
  launchId?: string;
  testCaseId?: string;
  entityTypes?: string;
  statusIds?: string;
};

function parseUniqueness(value: string | undefined): BehaviorsTreeUniqueness {
  if (value === 'testCaseId' || value === 'overall') {
    return value;
  }
  return 'params';
}

function BusinessPageContent() {
  const { useParams } = useUrlParams();

  const { urlParams, setUrlParams } = useParams<BusinessUrlParams>({
    uniqueness: { defaultValue: 'params' },
    'name~cnt': { defaultValue: undefined },
    attr: { defaultValue: undefined },
    launchAttr: { defaultValue: undefined },
    launchId: { defaultValue: undefined },
    testCaseId: { defaultValue: undefined },
    entityTypes: { defaultValue: undefined },
    statusIds: { defaultValue: undefined },
  });

  const uniqueness = parseUniqueness(urlParams.uniqueness);

  const filters = {
    uniqueness,
    'name~cnt': urlParams['name~cnt'],
    attr: toAttrQuery(urlParams.attr),
    launchAttr: toAttrQuery(urlParams.launchAttr),
    launchId: urlParams.launchId,
    testCaseId: urlParams.testCaseId,
    entityTypes: urlParams.entityTypes
      ? (urlParams.entityTypes.split(',') as TestEntityType[])
      : undefined,
    statusIds: urlParams.statusIds
      ? urlParams.statusIds.split(',').filter(Boolean)
      : undefined,
  };

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <BehaviorsTree
        filters={filters}
        onFiltersChange={next => {
          setUrlParams({
            uniqueness:
              next.uniqueness === 'params' ? undefined : next.uniqueness,
            'name~cnt': next['name~cnt'],
            launchId: next.launchId,
            testCaseId: next.testCaseId,
            entityTypes: next.entityTypes?.join(','),
            statusIds:
              next.statusIds && next.statusIds.length > 0
                ? next.statusIds.join(',')
                : undefined,
            attr: fromAttrQuery(next.attr),
            launchAttr: fromAttrQuery(next.launchAttr),
          });
        }}
      />
    </div>
  );
}

export default function BusinessPage() {
  return <BusinessPageContent />;
}
