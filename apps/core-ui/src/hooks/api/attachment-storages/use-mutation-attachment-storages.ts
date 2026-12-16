import {
  createAttachmentStorageMutation,
  deleteAttachmentStorageMutation,
  findAttachmentStoragesQueryKey,
  patchAttachmentStorageMutation,
} from '@total-report/core-contract/client/react-query';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { client } from '@/lib/api-client.js';

export const useCreateAttachmentStorage = () => {
  const queryClient = useQueryClient();
  return useMutation({
    ...createAttachmentStorageMutation({ client }),
    onSuccess: async () => {
      await queryClient.invalidateQueries({
        queryKey: findAttachmentStoragesQueryKey({ client }),
      });
    },
  });
};

export const usePatchAttachmentStorage = () => {
  const queryClient = useQueryClient();
  return useMutation({
    ...patchAttachmentStorageMutation({ client }),
    onSuccess: async () => {
      await queryClient.invalidateQueries({
        queryKey: findAttachmentStoragesQueryKey({ client }),
      });
    },
  });
};

export const useDeleteAttachmentStorage = () => {
  const queryClient = useQueryClient();
  return useMutation({
    ...deleteAttachmentStorageMutation({ client }),
    onSuccess: async () => {
      await queryClient.invalidateQueries({
        queryKey: findAttachmentStoragesQueryKey({ client }),
      });
    },
  });
};
