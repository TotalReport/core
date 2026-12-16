import { findAttachmentStoragesOptions } from '@total-report/core-contract/client/react-query';
import { client } from '@/lib/api-client.js';
import { useApiQuery } from '@/lib/use-api-query.js';

export const useFindAttachmentStorages = (params?: { enabled?: boolean }) =>
  useApiQuery({
    ...findAttachmentStoragesOptions({ client }),
    enabled: params?.enabled !== false,
  });
