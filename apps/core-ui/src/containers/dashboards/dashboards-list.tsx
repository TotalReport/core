import { useNavigate } from '@modern-js/runtime/router';
import { MoreHorizontal, Plus } from 'lucide-react';
import { useState } from 'react';
import { Button } from '@/components/ui/button.js';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu.js';
import { Input } from '@/components/ui/input.js';
import { EntityAuditInline } from '@/containers/detail/entity-audit.js';
import { EntityListShell } from '@/containers/list/entity-list-shell.jsx';
import { SelectableListRow } from '@/containers/list/selectable-list-row.jsx';
import { listFilterItems } from '@/containers/list-filters/filter-items.jsx';
import type { ListFilterItem } from '@/containers/list-filters/list-filter-types.js';
import { ListFiltersChrome } from '@/containers/list-filters/list-filters-chrome.jsx';
import { useFindDashboards } from '@/hooks/api/dashboards/use-find-dashboards.js';
import {
  useCopyDashboard,
  useCreateDashboard,
  useDeleteDashboard,
} from '@/hooks/api/dashboards/use-mutation-dashboards.js';
import { newUuidV7 } from '@/lib/uuidv7.js';

type DashboardsFilters = { titleContains?: string };

const DASHBOARD_FILTERS: ListFilterItem<DashboardsFilters>[] = [
  listFilterItems<DashboardsFilters>().search({
    field: 'titleContains',
    placeholder: 'Search by title…',
  }),
];

export function DashboardsList({
  pagination,
  titleContains,
  onTitleContainsChange,
}: {
  pagination: {
    page: number;
    pageSize: number;
    setPage: (page: number) => void;
    setPageSize: (pageSize: number) => void;
  };
  titleContains?: string;
  onTitleContainsChange: (value: string | undefined) => void;
}) {
  const navigate = useNavigate();
  const [draftTitle, setDraftTitle] = useState('');
  const [busyId, setBusyId] = useState<string | null>(null);
  const offset = (pagination.page - 1) * pagination.pageSize;

  const query = useFindDashboards({
    pagination: { offset, limit: pagination.pageSize },
    filters: { titleContains },
  });
  const createMutation = useCreateDashboard();
  const copyMutation = useCopyDashboard();
  const deleteMutation = useDeleteDashboard();

  const items = query.data?.body.items ?? [];
  const total = query.data?.body.pagination.total ?? 0;
  const rowBusy = createMutation.isPending || busyId !== null;

  const createDashboard = async () => {
    const title = draftTitle.trim() || 'Untitled dashboard';
    const created = await createMutation.mutateAsync({
      body: {
        id: newUuidV7(),
        title,
        variables: {},
      },
    });
    setDraftTitle('');
    navigate(`/dashboards/${created.id}`);
  };

  const copyDashboard = async (id: string) => {
    setBusyId(id);
    try {
      const created = await copyMutation.mutateAsync({ id });
      navigate(`/dashboards/${created.id}`);
    } finally {
      setBusyId(null);
    }
  };

  const deleteDashboard = async (id: string) => {
    setBusyId(id);
    try {
      await deleteMutation.mutateAsync({ path: { id } });
    } finally {
      setBusyId(null);
    }
  };

  return (
    <ListFiltersChrome
      title="Dashboards"
      filters={{ titleContains }}
      filterItems={DASHBOARD_FILTERS}
      onFiltersChange={next => onTitleContainsChange(next.titleContains)}
      actions={
        <>
          <Input
            className="h-8 w-56"
            placeholder="New dashboard title"
            value={draftTitle}
            onChange={event => setDraftTitle(event.target.value)}
            onKeyDown={event => {
              if (event.key === 'Enter') {
                void createDashboard();
              }
            }}
          />
          <Button
            type="button"
            size="sm"
            disabled={createMutation.isPending}
            onClick={() => void createDashboard()}
          >
            <Plus />
            Create
          </Button>
        </>
      }
    >
      <EntityListShell
        isPending={query.isPending}
        isError={query.isError}
        onRetry={() => void query.refetch()}
        isEmpty={items.length === 0}
        emptyTitle="No dashboards yet"
        emptyDescription="Create a dashboard to arrange text and status-count widgets."
        pagination={{
          page: pagination.page,
          pageSize: pagination.pageSize,
          totalItems: total,
          setPage: pagination.setPage,
          setPageSize: pagination.setPageSize,
        }}
      >
        <div className="flex flex-col gap-1 p-2">
          {items.map(item => (
            <div key={item.id} className="group relative">
              <SelectableListRow
                title={item.title}
                timestamp={item.updatedTimestamp}
                meta={<EntityAuditInline entity={item} />}
                selected={false}
                onClick={() => navigate(`/dashboards/${item.id}`)}
                className="pr-10"
              />
              <div className="absolute top-2 right-2">
                <DropdownMenu>
                  <DropdownMenuTrigger asChild>
                    <Button
                      type="button"
                      size="icon-xs"
                      variant="ghost"
                      aria-label={`Actions for ${item.title}`}
                      disabled={rowBusy}
                      onClick={event => event.stopPropagation()}
                    >
                      <MoreHorizontal />
                    </Button>
                  </DropdownMenuTrigger>
                  <DropdownMenuContent
                    align="end"
                    onClick={event => event.stopPropagation()}
                  >
                    <DropdownMenuItem
                      disabled={busyId === item.id}
                      onSelect={() => void copyDashboard(item.id)}
                    >
                      Copy
                    </DropdownMenuItem>
                    <DropdownMenuItem
                      variant="destructive"
                      disabled={busyId === item.id}
                      onSelect={() => void deleteDashboard(item.id)}
                    >
                      Delete
                    </DropdownMenuItem>
                  </DropdownMenuContent>
                </DropdownMenu>
              </div>
            </div>
          ))}
        </div>
      </EntityListShell>
    </ListFiltersChrome>
  );
}
