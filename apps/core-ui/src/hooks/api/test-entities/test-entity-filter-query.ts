import type { TestEntityType } from '@total-report/core-contract/client';
/**
 * Shared filter key + query fragments for test-entity list/tree hooks.
 * Keeps the test list and the behaviors and packages trees in sync on common fields.
 */
export type TestEntityFilterQueryFields = {
  launchId?: string;
  testCaseId?: string;
  entityTypes?: TestEntityType[];
  statusIds?: string[];
  'name~cnt'?: string;
  attr?: string[];
  launchAttr?: string[];
};

export function testEntityFilterQueryParts(
  filters: TestEntityFilterQueryFields,
) {
  return {
    queryKey: [
      filters.launchId,
      filters.testCaseId,
      filters.entityTypes,
      filters.statusIds,
      filters['name~cnt'],
      filters.attr,
      filters.launchAttr,
    ] as const,
    query: {
      launchId: filters.launchId,
      testCaseId: filters.testCaseId,
      entityTypes: filters.entityTypes,
      statusIds: filters.statusIds,
      'name~cnt': filters['name~cnt'],
      attr: filters.attr,
      launchAttr: filters.launchAttr,
    },
  };
}
