import {
  type QueryKey,
  type UseQueryOptions,
  type UseQueryResult,
  useQuery,
} from '@tanstack/react-query';

export type ContractQueryData<TBody> = {
  status: 200;
  body: TBody;
};

export type ApiQueryResult<TBody, TError = Error> = Omit<
  UseQueryResult<TBody, TError>,
  'data'
> & {
  data: ContractQueryData<TBody> | undefined;
};

/**
 * Adapts Hey API / TanStack query results to the previous ts-rest shape
 * `{ status, body }` expected by existing UI containers.
 */
export const useApiQuery = <
  TQueryFnData,
  TError = Error,
  TQueryKey extends QueryKey = QueryKey,
>(
  options: UseQueryOptions<TQueryFnData, TError, TQueryFnData, TQueryKey>,
): ApiQueryResult<TQueryFnData, TError> => {
  const query = useQuery(options);

  return {
    ...query,
    data:
      query.data !== undefined
        ? { status: 200 as const, body: query.data }
        : undefined,
  };
};
