import { findAttachmentStorageTypesOptions } from '@total-report/core-contract/client/react-query';
import { client } from '@/lib/api-client.js';
import { useApiQuery } from '@/lib/use-api-query.js';

export const useFindAttachmentStorageTypes = (params?: {
  enabled?: boolean;
}) =>
  useApiQuery({
    ...findAttachmentStorageTypesOptions({ client }),
    enabled: params?.enabled !== false,
  });
