import type { contract } from '@total-report/core-contract/contract';
import type { ClientInferResponseBody } from '@ts-rest/core';
import { api } from '@/lib/api-client.js';

export const useReadTest = ({ testId, enabled }: ReadTestParams) => {
  return api.readTest.useQuery({
    queryKey: ['test', testId],
    queryData: {
      params: {
        id: testId ?? '',
      },
    },
    enabled: enabled !== false && testId !== null,
  });
};

export type ReadTestParams = {
  testId: string | null;
  enabled?: boolean;
};

export type ReadTestResponseData = ClientInferResponseBody<
  typeof contract.readTest,
  200
>;
