import { useNavigate, useSearchParams } from '@modern-js/runtime/router';
import type { TestEntityType } from '@total-report/core-contract/client';
import {
  type TestUniqueness,
  TestUniquenessValues,
} from '@total-report/core-contract/tests';
import { SavedFilterAlert } from '@/containers/list-filters/saved-filter-control.jsx';
import { TestsListBlock } from '@/containers/tests-list/tests-list-block.jsx';
import { useReadSavedFilter } from '@/hooks/api/saved-filters/use-saved-filters.js';
import { useUrlParams } from '@/hooks/url/use-url-params.jsx';
import { fromAttrQuery, toAttrQuery } from '@/lib/attr.js';
import type TestsUrlParams from '@/types/tests-url-params.js';

export const title = 'Tests - Total Report';

type TestsPageUrlParams = TestsUrlParams & {
  uniqueness?: string;
};

function parseUniqueness(value: string | undefined): TestUniqueness {
  if (
    value !== undefined &&
    (TestUniquenessValues as readonly string[]).includes(value)
  ) {
    return value as TestUniqueness;
  }
  return 'none';
}

function TestsPageContent() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const { useParams } = useUrlParams();

  const { urlParams, setUrlParams } = useParams<TestsPageUrlParams>({
    page: { defaultValue: 1, constraintFn: v => Math.max(1, v) },
    pageSize: { defaultValue: 10, constraintFn: v => Math.max(1, v) },
    uniqueness: { defaultValue: 'none' },
    'name~cnt': { defaultValue: undefined },
    attr: { defaultValue: undefined },
    launchAttr: { defaultValue: undefined },
    launchId: { defaultValue: undefined },
    issueId: { defaultValue: undefined },
    savedFilterId: { defaultValue: undefined },
    testCaseId: { defaultValue: undefined },
    parametersHash: { defaultValue: undefined },
    externalParametersHash: { defaultValue: undefined },
    entityTypes: { defaultValue: undefined },
    statusIds: { defaultValue: undefined },
    testId: { defaultValue: undefined },
  });

  const { page, pageSize } = urlParams;
  const savedFilterId = urlParams.savedFilterId || undefined;
  const savedFilter = useReadSavedFilter(savedFilterId);
  const hasExplicitUniqueness =
    searchParams.has('uniqueness') &&
    (TestUniquenessValues as readonly string[]).includes(
      urlParams.uniqueness ?? '',
    );
  const useSavedUniqueness =
    savedFilterId !== undefined && !hasExplicitUniqueness;
  const saved = savedFilter.data?.body;
  const uniqueness = useSavedUniqueness
    ? saved?.type === 'tests'
      ? (saved.filter.uniqueness ?? 'none')
      : 'none'
    : parseUniqueness(urlParams.uniqueness);

  const filters = {
    uniqueness,
    'name~cnt': urlParams['name~cnt'],
    attr: toAttrQuery(urlParams.attr),
    launchAttr: toAttrQuery(urlParams.launchAttr),
    launchId: urlParams.launchId,
    issueId: urlParams.issueId,
    savedFilterId,
    testCaseId: urlParams.testCaseId,
    parametersHash: urlParams.parametersHash,
    externalParametersHash: urlParams.externalParametersHash,
    entityTypes: urlParams.entityTypes
      ? (urlParams.entityTypes.split(',') as TestEntityType[])
      : undefined,
    statusIds: urlParams.statusIds
      ? urlParams.statusIds.split(',').filter(Boolean)
      : undefined,
  };

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <SavedFilterAlert id={savedFilterId} type="tests" />
      <TestsListBlock
        pagination={{
          page,
          pageSize,
          setPage: p => setUrlParams({ page: p }),
          setPageSize: s => setUrlParams({ pageSize: s, page: 1 }),
        }}
        filters={filters}
        useSavedUniqueness={useSavedUniqueness}
        onFiltersChange={next => {
          let nextUniqueness: string | undefined =
            next.uniqueness === 'none' ? undefined : next.uniqueness;
          if (next.savedFilterId) {
            if (next.savedFilterId !== savedFilterId) {
              nextUniqueness = undefined;
            } else if (
              next.uniqueness === uniqueness &&
              !hasExplicitUniqueness
            ) {
              nextUniqueness = undefined;
            } else {
              nextUniqueness = next.uniqueness;
            }
          }
          setUrlParams({
            uniqueness: nextUniqueness,
            'name~cnt': next['name~cnt'],
            launchId: next.launchId,
            issueId: next.issueId,
            savedFilterId: next.savedFilterId || undefined,
            testCaseId: next.testCaseId,
            parametersHash: next.parametersHash,
            externalParametersHash: next.externalParametersHash,
            entityTypes: next.entityTypes?.join(','),
            statusIds:
              next.statusIds && next.statusIds.length > 0
                ? next.statusIds.join(',')
                : undefined,
            attr: fromAttrQuery(next.attr),
            launchAttr: fromAttrQuery(next.launchAttr),
            page: 1,
          });
        }}
        selection={{
          selectedId: urlParams.testId ?? null,
          onSelect: sel => {
            navigate(`/tests/${sel.id}`);
          },
        }}
      />
    </div>
  );
}

export default function TestsPage() {
  return <TestsPageContent />;
}
