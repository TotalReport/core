import { keepPreviousData, useQuery } from '@tanstack/react-query';
import {
  findLaunchAttributeKeysOptions,
  findLaunchAttributeValuesOptions,
  findTestAttributeKeysOptions,
  findTestAttributeValuesOptions,
} from '@total-report/core-contract/client/react-query';
import { useEffect, useState } from 'react';
import { client } from '@/lib/api-client.js';

/** Entity whose attributes are suggested. */
export type AttributeEntity = 'launch' | 'test';

const DEBOUNCE_MS = 200;

const useDebouncedValue = <T>(value: T): T => {
  const [debounced, setDebounced] = useState(value);
  useEffect(() => {
    const timer = setTimeout(() => setDebounced(value), DEBOUNCE_MS);
    return () => clearTimeout(timer);
  }, [value]);
  return debounced;
};

const keyOptions = {
  launch: findLaunchAttributeKeysOptions,
  test: findTestAttributeKeysOptions,
};

const valueOptions = {
  launch: findLaunchAttributeValuesOptions,
  test: findTestAttributeValuesOptions,
};

/** Distinct keys used by `entity`, matching the typed prefix. */
export const useAttributeKeySuggestions = (
  entity: AttributeEntity | undefined,
  search: string,
): string[] => {
  const debounced = useDebouncedValue(search.trim());
  const query = useQuery({
    ...keyOptions[entity ?? 'test']({
      client,
      query: { search: debounced || undefined },
    }),
    enabled: entity !== undefined,
    placeholderData: keepPreviousData,
  });
  return query.data?.items ?? [];
};

/** Distinct values for `key` (empty for keyless tags) used by `entity`. */
export const useAttributeValueSuggestions = (
  entity: AttributeEntity | undefined,
  key: string,
  search: string,
): string[] => {
  const debouncedKey = useDebouncedValue(key.trim());
  const debouncedSearch = useDebouncedValue(search.trim());
  const query = useQuery({
    ...valueOptions[entity ?? 'test']({
      client,
      query: {
        key: debouncedKey || undefined,
        search: debouncedSearch || undefined,
      },
    }),
    enabled: entity !== undefined,
    placeholderData: keepPreviousData,
  });
  return query.data?.items ?? [];
};
