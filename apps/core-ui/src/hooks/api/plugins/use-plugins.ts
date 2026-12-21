import { useMutation, useQueryClient } from '@tanstack/react-query';
import type { Plugin, PluginState } from '@total-report/core-contract/client';
import {
  createPluginMutation,
  findPluginsOptions,
  findPluginsQueryKey,
  installPluginMutation,
  readPluginUninstallImpactOptions,
  uninstallPluginMutation,
} from '@total-report/core-contract/client/react-query';
import { client } from '@/lib/api-client.js';
import { useApiQuery } from '@/lib/use-api-query.js';

const JOB_STATES: PluginState[] = ['installing', 'upgrading', 'uninstalling'];

export const isPluginBusy = (plugin: Plugin) =>
  JOB_STATES.includes(plugin.state);

/** Polls while a background job is running for any plugin. */
export const useFindPlugins = (enabled = true) =>
  useApiQuery({
    ...findPluginsOptions({ client }),
    enabled,
    refetchInterval: query =>
      query.state.data?.items.some(isPluginBusy) ? 2000 : false,
  });

export const usePluginUninstallImpact = (id: string | undefined) =>
  useApiQuery({
    ...readPluginUninstallImpactOptions({ client, path: { id: id ?? '' } }),
    enabled: id !== undefined,
  });

const useInvalidatePlugins = () => {
  const queryClient = useQueryClient();
  return () =>
    queryClient.invalidateQueries({
      queryKey: findPluginsQueryKey({ client }),
    });
};

export const useUploadPlugin = () => {
  const invalidate = useInvalidatePlugins();
  return useMutation({
    ...createPluginMutation({ client }),
    onSuccess: invalidate,
  });
};

export const useInstallPlugin = () => {
  const invalidate = useInvalidatePlugins();
  return useMutation({
    ...installPluginMutation({ client }),
    onSuccess: invalidate,
  });
};

export const useUninstallPlugin = () => {
  const invalidate = useInvalidatePlugins();
  return useMutation({
    ...uninstallPluginMutation({ client }),
    onSuccess: invalidate,
  });
};

export type { Plugin, PluginState };
