import type { SavedFilterType } from '@total-report/core-contract/client';
import {
  findSavedFiltersOptions,
  readSavedFilterOptions,
} from '@total-report/core-contract/client/react-query';
import { client } from '@/lib/api-client.js';
import { useApiQuery } from '@/lib/use-api-query.js';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export const isSavedFilterId = (id: string | undefined): id is string =>
  id !== undefined && UUID.test(id);

export const useReadSavedFilter = (id: string | undefined) =>
  useApiQuery({
    ...readSavedFilterOptions({
      client,
      path: { id: id ?? '' },
    }),
    enabled: isSavedFilterId(id),
    retry: false,
  });

export const useFindSavedFilters = (type: SavedFilterType) =>
  useApiQuery({
    ...findSavedFiltersOptions({
      client,
      query: { type, limit: 100, offset: 0 },
    }),
  });
