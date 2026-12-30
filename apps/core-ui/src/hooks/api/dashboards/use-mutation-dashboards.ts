import { useMutation, useQueryClient } from '@tanstack/react-query';
import {
  createDashboard,
  createDashboardWidget,
  type DashboardDetail,
  readDashboard,
} from '@total-report/core-contract/client';
import {
  createDashboardMutation,
  createDashboardWidgetMutation,
  deleteDashboardMutation,
  deleteDashboardWidgetMutation,
  findDashboardsQueryKey,
  moveDashboardWidgetMutation,
  patchDashboardMutation,
  patchDashboardWidgetMutation,
  readDashboardQueryKey,
  recalculateDashboardMutation,
  recalculateDashboardWidgetMutation,
  updateDashboardLayoutMutation,
} from '@total-report/core-contract/client/react-query';
import { client } from '@/lib/api-client.js';
import { newUuidV7 } from '@/lib/uuidv7.js';

const invalidateDashboard = (
  queryClient: ReturnType<typeof useQueryClient>,
  dashboardId: string,
) =>
  Promise.all([
    queryClient.invalidateQueries({
      queryKey: findDashboardsQueryKey({ client }),
    }),
    queryClient.invalidateQueries({
      queryKey: readDashboardQueryKey({ client, path: { id: dashboardId } }),
    }),
  ]);

export const useCreateDashboard = () => {
  const queryClient = useQueryClient();
  return useMutation({
    ...createDashboardMutation({ client }),
    onSuccess: async () => {
      await queryClient.invalidateQueries({
        queryKey: findDashboardsQueryKey({ client }),
      });
    },
  });
};

export const usePatchDashboard = () => {
  const queryClient = useQueryClient();
  return useMutation({
    ...patchDashboardMutation({ client }),
    onSuccess: async (_data, variables) => {
      await invalidateDashboard(queryClient, variables.path.id);
    },
  });
};

export const useDeleteDashboard = () => {
  const queryClient = useQueryClient();
  return useMutation({
    ...deleteDashboardMutation({ client }),
    onSuccess: async () => {
      await queryClient.invalidateQueries({
        queryKey: findDashboardsQueryKey({ client }),
      });
    },
  });
};

/** Duplicate a dashboard (variables + widgets). Opens as "{title} (copy)". */
export const useCopyDashboard = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ id }: { id: string }) => {
      const { data: source } = await readDashboard({
        client,
        path: { id },
        throwOnError: true,
      });
      const { data: created } = await createDashboard({
        client,
        body: {
          id: newUuidV7(),
          title: `${source.title} (copy)`,
          variables: source.variables,
        },
        throwOnError: true,
      });
      const widgets = [...source.widgets].sort(
        (a, b) => a.priority - b.priority || a.id.localeCompare(b.id),
      );
      for (const widget of widgets) {
        await createDashboardWidget({
          client,
          path: { dashboardId: created.id },
          body: {
            id: newUuidV7(),
            typeId: widget.typeId,
            title: widget.title,
            config: widget.config,
            layoutW: widget.layoutW,
            layoutH: widget.layoutH,
            disabled: widget.disabled,
          },
          throwOnError: true,
        });
      }
      return created;
    },
    onSuccess: async () => {
      await queryClient.invalidateQueries({
        queryKey: findDashboardsQueryKey({ client }),
      });
    },
  });
};

export const useCreateDashboardWidget = () => {
  const queryClient = useQueryClient();
  return useMutation({
    ...createDashboardWidgetMutation({ client }),
    onSuccess: async (_data, variables) => {
      await invalidateDashboard(queryClient, variables.path.dashboardId);
    },
  });
};

export const usePatchDashboardWidget = () => {
  const queryClient = useQueryClient();
  return useMutation({
    ...patchDashboardWidgetMutation({ client }),
    onMutate: async variables => {
      const queryKey = readDashboardQueryKey({
        client,
        path: { id: variables.path.dashboardId },
      });
      await queryClient.cancelQueries({ queryKey });
      const previous = queryClient.getQueryData<DashboardDetail>(queryKey);
      if (previous !== undefined) {
        const body = variables.body;
        queryClient.setQueryData<DashboardDetail>(queryKey, {
          ...previous,
          widgets: previous.widgets.map(widget =>
            widget.id !== variables.path.widgetId
              ? widget
              : {
                  ...widget,
                  ...(body.title !== undefined ? { title: body.title } : {}),
                  ...(body.config !== undefined ? { config: body.config } : {}),
                  ...(body.layoutW !== undefined
                    ? { layoutW: body.layoutW }
                    : {}),
                  ...(body.layoutH !== undefined
                    ? { layoutH: body.layoutH }
                    : {}),
                  ...(body.disabled !== undefined
                    ? { disabled: body.disabled }
                    : {}),
                },
          ),
        });
      }
      return { previous, queryKey };
    },
    onError: (_error, _variables, context) => {
      if (context?.previous !== undefined) {
        queryClient.setQueryData(context.queryKey, context.previous);
      }
    },
    onSettled: async (_data, _error, variables) => {
      await invalidateDashboard(queryClient, variables.path.dashboardId);
    },
  });
};

export const useDeleteDashboardWidget = () => {
  const queryClient = useQueryClient();
  return useMutation({
    ...deleteDashboardWidgetMutation({ client }),
    onSuccess: async (_data, variables) => {
      await invalidateDashboard(queryClient, variables.path.dashboardId);
    },
  });
};

export const useUpdateDashboardLayout = () => {
  const queryClient = useQueryClient();
  return useMutation({
    ...updateDashboardLayoutMutation({ client }),
    onSuccess: async (_data, variables) => {
      await invalidateDashboard(queryClient, variables.path.id);
    },
  });
};

export const useMoveDashboardWidget = () => {
  const queryClient = useQueryClient();
  return useMutation({
    ...moveDashboardWidgetMutation({ client }),
    onSuccess: async (_data, variables) => {
      await invalidateDashboard(queryClient, variables.path.dashboardId);
    },
  });
};

export const useRecalculateDashboard = () => {
  const queryClient = useQueryClient();
  return useMutation({
    ...recalculateDashboardMutation({ client }),
    onSuccess: async (_data, variables) => {
      await invalidateDashboard(queryClient, variables.path.id);
    },
  });
};

export const useRecalculateDashboardWidget = () => {
  const queryClient = useQueryClient();
  return useMutation({
    ...recalculateDashboardWidgetMutation({ client }),
    onSuccess: async (_data, variables) => {
      await invalidateDashboard(queryClient, variables.path.dashboardId);
    },
  });
};
