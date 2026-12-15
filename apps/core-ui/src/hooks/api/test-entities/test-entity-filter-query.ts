/**
 * Shared filter key + query fragments for test-entity list/tree hooks.
 * Keeps `useFindTestEntities` and `useFindBusinessTree` in sync on common fields.
 */
export type TestEntityFilterQueryFields = {
  launchId?: string;
  correlationId?: string;
  entityTypes?: ('beforeTest' | 'test' | 'afterTest')[];
  statusIds?: string[];
  'title~cnt'?: string;
  attr?: string[];
};

export function testEntityFilterQueryParts(
  filters: TestEntityFilterQueryFields,
) {
  return {
    queryKey: [
      filters.launchId,
      filters.correlationId,
      filters.entityTypes,
      filters.statusIds,
      filters['title~cnt'],
      filters.attr,
    ] as const,
    query: {
      launchId: filters.launchId,
      correlationId: filters.correlationId,
      entityTypes: filters.entityTypes,
      statusIds: filters.statusIds,
      'title~cnt': filters['title~cnt'],
      attr: filters.attr,
    },
  };
}
