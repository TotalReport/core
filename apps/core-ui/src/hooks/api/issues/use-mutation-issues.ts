import { useMutation, useQueryClient } from '@tanstack/react-query';
import {
  patchIssueMutation,
  patchTestIssueMutation,
} from '@total-report/core-contract/client/react-query';
import { client } from '@/lib/api-client.js';

const invalidateIssues = (queryClient: ReturnType<typeof useQueryClient>) =>
  queryClient.invalidateQueries({
    predicate: query => {
      const head = query.queryKey[0];
      if (typeof head !== 'object' || head === null || !('_id' in head)) {
        return false;
      }
      const id = head._id;
      return (
        id === 'findIssues' ||
        id === 'readIssue' ||
        id === 'findTestIssues' ||
        id === 'countIssuesBySeverity'
      );
    },
  });

export const usePatchIssue = () => {
  const queryClient = useQueryClient();
  return useMutation({
    ...patchIssueMutation({ client }),
    onSuccess: async () => {
      await invalidateIssues(queryClient);
    },
  });
};

export const usePatchTestIssue = () => {
  const queryClient = useQueryClient();
  return useMutation({
    ...patchTestIssueMutation({ client }),
    onSuccess: async () => {
      await invalidateIssues(queryClient);
    },
  });
};
