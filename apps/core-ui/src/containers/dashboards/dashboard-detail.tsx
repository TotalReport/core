import { Link } from '@modern-js/runtime/router';
import type { DashboardWidget } from '@total-report/core-contract/client';
import { Plus, RefreshCw, Settings } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { Button } from '@/components/ui/button.js';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu.js';
import { Input } from '@/components/ui/input.js';
import { Label } from '@/components/ui/label.js';
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetFooter,
  SheetHeader,
  SheetTitle,
} from '@/components/ui/sheet.js';
import { DetailPageLayout } from '@/containers/detail/detail-page-layout.jsx';
import { EntityAuditFields } from '@/containers/detail/entity-audit.js';
import { MetaGrid } from '@/containers/detail/meta-grid.js';
import { useFindDashboardWidgetTypes } from '@/hooks/api/dashboards/use-find-dashboard-widget-types.js';
import {
  useCreateDashboardWidget,
  useDeleteDashboardWidget,
  useMoveDashboardWidget,
  usePatchDashboard,
  usePatchDashboardWidget,
  useRecalculateDashboard,
  useRecalculateDashboardWidget,
} from '@/hooks/api/dashboards/use-mutation-dashboards.js';
import { useReadDashboard } from '@/hooks/api/dashboards/use-read-dashboard.js';
import { mutationErrorMessage } from '@/lib/json-schema-validate.js';
import { newUuidV7 } from '@/lib/uuidv7.js';
import { DashboardWidgetTile } from './dashboard-widget-tile.jsx';
import {
  defaultWidgetConfig,
  defaultWidgetLayout,
  defaultWidgetTitle,
} from './default-widget-config.js';

export function DashboardDetail({ dashboardId }: { dashboardId: string }) {
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [titleText, setTitleText] = useState('');
  const [variablesText, setVariablesText] = useState('{}');
  const [saveError, setSaveError] = useState<string | null>(null);
  const [saveOk, setSaveOk] = useState(false);
  const [editingWidgetId, setEditingWidgetId] = useState<string | null>(null);
  const [addWidgetError, setAddWidgetError] = useState<string | null>(null);

  const query = useReadDashboard({
    id: dashboardId,
    pollWhileCalculating: true,
  });
  const widgetTypesQuery = useFindDashboardWidgetTypes();
  const patchDashboard = usePatchDashboard();
  const createWidget = useCreateDashboardWidget();
  const patchWidget = usePatchDashboardWidget();
  const deleteWidget = useDeleteDashboardWidget();
  const moveWidget = useMoveDashboardWidget();
  const recalcDashboard = useRecalculateDashboard();
  const recalcWidget = useRecalculateDashboardWidget();

  const dashboard = query.data?.body;
  const widgets = useMemo(() => {
    const items = dashboard?.widgets ?? [];
    return [...items].sort((a, b) => a.priority - b.priority);
  }, [dashboard?.widgets]);
  const widgetTypes = widgetTypesQuery.data?.body.items ?? [];

  // biome-ignore lint/correctness/useExhaustiveDependencies: reset the form only when switching dashboards or saving changes, preserving edits during polling
  useEffect(() => {
    if (dashboard !== undefined) {
      setTitleText(dashboard.title);
      setVariablesText(JSON.stringify(dashboard.variables, null, 2));
      setSaveError(null);
      setSaveOk(false);
    }
  }, [dashboard?.id, dashboard?.updatedTimestamp]);

  const saveDashboard = async () => {
    setSaveOk(false);
    const title = titleText.trim();
    if (title.length === 0) {
      setSaveError('Title is required.');
      return;
    }

    let variables: Record<string, unknown>;
    try {
      const parsed = JSON.parse(variablesText) as unknown;
      if (
        parsed === null ||
        typeof parsed !== 'object' ||
        Array.isArray(parsed)
      ) {
        setSaveError('Variables must be a JSON object.');
        return;
      }
      variables = parsed as Record<string, unknown>;
    } catch (error) {
      const detail =
        error instanceof SyntaxError ? error.message : 'Unknown parse error.';
      setSaveError(`Variables are not valid JSON: ${detail}`);
      return;
    }

    try {
      setSaveError(null);
      await patchDashboard.mutateAsync({
        path: { id: dashboardId },
        body: { title, variables },
      });
      setSaveOk(true);
    } catch (error) {
      setSaveError(mutationErrorMessage(error));
    }
  };

  const addWidgetOfType = async (typeId: string) => {
    setAddWidgetError(null);
    const selectedType = widgetTypes.find(type => type.id === typeId);
    const layout = defaultWidgetLayout(typeId);
    const id = newUuidV7();
    try {
      await createWidget.mutateAsync({
        path: { dashboardId },
        body: {
          id,
          typeId,
          title: defaultWidgetTitle(typeId, selectedType?.title ?? typeId),
          config: defaultWidgetConfig(typeId),
          layoutW: layout.layoutW,
          layoutH: layout.layoutH,
        },
      });
      setEditingWidgetId(id);
    } catch (error) {
      setAddWidgetError(mutationErrorMessage(error));
    }
  };

  return (
    <DetailPageLayout
      isPending={query.isPending}
      isError={query.isError || (query.isSuccess && dashboard === undefined)}
      onRetry={() => void query.refetch()}
      contentClassName="flex min-h-0 flex-1 flex-col overflow-hidden"
    >
      {dashboard && (
        <>
          <div className="shrink-0 border-b px-4 py-3">
            <div className="flex flex-wrap items-center gap-2">
              <Link
                to="/dashboards"
                className="text-sm text-muted-foreground hover:underline"
              >
                Dashboards
              </Link>
              <span className="text-muted-foreground">/</span>
              <h1 className="min-w-0 truncate text-lg font-semibold tracking-tight">
                {dashboard.title}
              </h1>
              <div className="ml-auto flex flex-wrap items-center gap-2">
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  disabled={recalcDashboard.isPending}
                  onClick={() =>
                    void recalcDashboard.mutateAsync({
                      path: { id: dashboardId },
                    })
                  }
                >
                  <RefreshCw
                    className={
                      recalcDashboard.isPending ? 'animate-spin' : undefined
                    }
                  />
                  Recalculate all
                </Button>
                <DropdownMenu>
                  <DropdownMenuTrigger asChild>
                    <Button
                      type="button"
                      size="sm"
                      disabled={createWidget.isPending}
                    >
                      <Plus />
                      Add widget
                    </Button>
                  </DropdownMenuTrigger>
                  <DropdownMenuContent align="end">
                    {widgetTypes.map(type => (
                      <DropdownMenuItem
                        key={type.id}
                        onSelect={() => void addWidgetOfType(type.id)}
                      >
                        {type.title}
                      </DropdownMenuItem>
                    ))}
                  </DropdownMenuContent>
                </DropdownMenu>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={() => setSettingsOpen(true)}
                >
                  <Settings />
                  Settings
                </Button>
              </div>
            </div>
            <MetaGrid className="mt-3">
              <EntityAuditFields entity={dashboard} />
            </MetaGrid>
            {addWidgetError && (
              <p className="mt-2 text-sm text-destructive" role="alert">
                {addWidgetError}
              </p>
            )}
          </div>

          <Sheet
            open={settingsOpen}
            onOpenChange={open => {
              setSettingsOpen(open);
              if (open && dashboard !== undefined) {
                setTitleText(dashboard.title);
                setVariablesText(JSON.stringify(dashboard.variables, null, 2));
                setSaveError(null);
                setSaveOk(false);
              }
            }}
          >
            <SheetContent side="right" className="w-full gap-0 sm:max-w-md">
              <SheetHeader>
                <SheetTitle>Dashboard settings</SheetTitle>
                <SheetDescription>
                  Change the name and shared variables. Saving does not
                  recalculate widgets.
                </SheetDescription>
              </SheetHeader>
              <div className="flex min-h-0 flex-1 flex-col gap-4 overflow-auto px-4">
                <div>
                  <Label htmlFor="dashboard-title">Name</Label>
                  <Input
                    id="dashboard-title"
                    className="mt-1"
                    value={titleText}
                    onChange={event => {
                      setTitleText(event.target.value);
                      setSaveOk(false);
                      setSaveError(null);
                    }}
                  />
                </div>
                <div>
                  <Label htmlFor="dashboard-variables">Variables (JSON)</Label>
                  <textarea
                    id="dashboard-variables"
                    className="mt-1 min-h-40 w-full rounded-md border bg-background px-3 py-2 font-mono text-xs"
                    value={variablesText}
                    onChange={event => {
                      setVariablesText(event.target.value);
                      setSaveOk(false);
                      setSaveError(null);
                    }}
                  />
                </div>
                {saveError && (
                  <p className="text-sm text-destructive" role="alert">
                    {saveError}
                  </p>
                )}
                {saveOk && !saveError && (
                  <p className="text-sm text-muted-foreground">Saved.</p>
                )}
              </div>
              <SheetFooter>
                <Button
                  type="button"
                  disabled={patchDashboard.isPending}
                  onClick={() => void saveDashboard()}
                >
                  Save
                </Button>
              </SheetFooter>
            </SheetContent>
          </Sheet>

          <div className="min-h-0 flex-1 overflow-auto p-4">
            {widgets.length === 0 ? (
              <p className="text-sm text-muted-foreground">
                No widgets yet. Use Add widget to place one.
              </p>
            ) : (
              <div className="grid grid-flow-dense grid-cols-1 items-start gap-3 sm:grid-cols-6 md:grid-cols-12">
                {widgets.map((widget: DashboardWidget, index) => {
                  const widgetType = widgetTypes.find(
                    type => type.id === widget.typeId,
                  );
                  const previous = widgets[index - 1];
                  const next = widgets[index + 1];
                  return (
                    <DashboardWidgetTile
                      key={widget.id}
                      widget={widget}
                      variables={dashboard.variables}
                      configSchema={
                        widgetType?.configSchema as
                          | Record<string, unknown>
                          | undefined
                      }
                      editing={editingWidgetId === widget.id}
                      onEditingChange={editing =>
                        setEditingWidgetId(editing ? widget.id : null)
                      }
                      saving={patchWidget.isPending}
                      recalculating={recalcWidget.isPending}
                      canMoveUp={previous !== undefined}
                      canMoveDown={next !== undefined}
                      onSave={async patch => {
                        await patchWidget.mutateAsync({
                          path: { dashboardId, widgetId: widget.id },
                          body: {
                            title: patch.title,
                            config: patch.config,
                          },
                        });
                      }}
                      onResize={size =>
                        patchWidget.mutateAsync({
                          path: { dashboardId, widgetId: widget.id },
                          body: {
                            layoutW: size.layoutW,
                            layoutH: size.layoutH,
                          },
                        })
                      }
                      onMoveUp={() => {
                        if (previous === undefined) {
                          return;
                        }
                        void moveWidget.mutateAsync({
                          path: { dashboardId, widgetId: widget.id },
                          body: {
                            placement: 'before',
                            relativeToWidgetId: previous.id,
                          },
                        });
                      }}
                      onMoveDown={() => {
                        if (next === undefined) {
                          return;
                        }
                        void moveWidget.mutateAsync({
                          path: { dashboardId, widgetId: widget.id },
                          body: {
                            placement: 'after',
                            relativeToWidgetId: next.id,
                          },
                        });
                      }}
                      onRecalculate={() =>
                        void recalcWidget.mutateAsync({
                          path: { dashboardId, widgetId: widget.id },
                        })
                      }
                      onToggleDisabled={() =>
                        void patchWidget.mutateAsync({
                          path: { dashboardId, widgetId: widget.id },
                          body: { disabled: !widget.disabled },
                        })
                      }
                      onDelete={() => {
                        if (editingWidgetId === widget.id) {
                          setEditingWidgetId(null);
                        }
                        void deleteWidget.mutateAsync({
                          path: { dashboardId, widgetId: widget.id },
                        });
                      }}
                    />
                  );
                })}
              </div>
            )}
          </div>
        </>
      )}
    </DetailPageLayout>
  );
}
