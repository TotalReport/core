import { FileText } from 'lucide-react';
import { AttributeBadges } from '@/components/ui/attribute-badges.js';
import ErrorRetry from '@/components/ui/error-retry.js';
import { Skeleton } from '@/components/ui/skeleton.jsx';
import { EntityAuditInline } from '@/containers/detail/entity-audit.js';
import { EntityListShell } from '@/containers/list/entity-list-shell.jsx';
import { SelectableListRow } from '@/containers/list/selectable-list-row.jsx';
import { StatusPill } from '@/containers/test-status/test-status-pill.jsx';
import { useFindStatus } from '@/hooks/api/statuses/use-find-status.jsx';
import {
  type TestEntity,
  useFindTestEntities,
} from '@/hooks/api/test-entities/use-find-test-entities.js';
import { getTestTypeFromEntityType } from '@/lib/test-utils.js';
import type { TestsUrlFilters } from '@/types/tests-url-params.js';
import type { SelectedTest } from './tests-list-block.jsx';

interface TestsListProps {
  pagination: {
    page: number;
    pageSize: number;
    setPage: (p: number) => void;
    setPageSize: (s: number) => void;
  };
  selection: {
    selectedId?: string;
    onSelect: (launchId: SelectedTest) => void;
  };
  filters: TestsUrlFilters;
  useSavedUniqueness?: boolean;
  onAttributeClick?: (attribute: { key?: string; value: string }) => void;
}

export const TestsList = ({
  pagination: { page, pageSize, setPage, setPageSize },
  selection: { selectedId, onSelect },
  filters,
  useSavedUniqueness,
  onAttributeClick,
}: TestsListProps) => {
  const testEntitiesQuery = useFindTestEntities({
    pagination: {
      offset: (page - 1) * pageSize,
      limit: pageSize,
    },
    filters: filters,
    useSavedUniqueness,
  });

  const items = testEntitiesQuery.data?.body.items ?? [];
  const paginationTotal = testEntitiesQuery.data?.body.pagination.total;

  return (
    <EntityListShell
      isPending={testEntitiesQuery.isPending}
      isError={testEntitiesQuery.isError}
      onRetry={() => testEntitiesQuery.refetch()}
      isEmpty={items.length === 0}
      emptyTitle="No tests found"
      pagination={
        paginationTotal !== undefined
          ? {
              page,
              pageSize,
              totalItems: paginationTotal,
              setPage,
              setPageSize,
            }
          : undefined
      }
    >
      {items.map(test => (
        <TestsListItem
          key={`${test.id}-${test.entityType}`}
          test={test}
          selected={test.id === selectedId}
          onClick={() =>
            onSelect({
              id: test.id,
              type: getTestTypeFromEntityType(test.entityType),
            })
          }
          onAttributeClick={onAttributeClick}
        />
      ))}
    </EntityListShell>
  );
};

type TestListItemProps = {
  test: TestEntity;
  selected: boolean;
  onClick: () => void;
  onAttributeClick?: (attribute: { key?: string; value: string }) => void;
};

export const TestsListItem = ({
  test,
  selected,
  onClick,
  onAttributeClick,
}: TestListItemProps) => {
  const handleClick = (e: React.MouseEvent<HTMLAnchorElement>) => {
    if (e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) {
      return;
    }
    e.preventDefault();
    onClick();
  };

  return (
    <SelectableListRow
      as="a"
      href={`/tests/${test.id}`}
      title={test.name}
      leading={
        <FileText
          className="size-3.5 shrink-0 text-muted-foreground"
          aria-hidden="true"
        />
      }
      timestamp={test.startedTimestamp}
      selected={selected}
      onClick={handleClick}
      meta={
        <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-muted-foreground">
          {test.statusId ? (
            <span className="inline-flex items-center gap-1.5 text-foreground/80">
              <StatusPill statusId={test.statusId} size="sm" />
              <TestListStatusName statusId={test.statusId} />
            </span>
          ) : (
            <span>No status</span>
          )}
          <span>•</span>
          <span>{test.entityType}</span>
          <div className="w-full">
            <EntityAuditInline entity={test} />
          </div>
        </div>
      }
      footer={
        <AttributeBadges
          attributes={test.attributes}
          onAttributeClick={onAttributeClick}
        />
      }
    />
  );
};

const TestListStatusName = ({ statusId }: { statusId: string }) => {
  const statusQuery = useFindStatus({
    filters: { id: statusId },
  });

  if (statusQuery.isPending) {
    return <Skeleton className="ml-2 h-4 w-16" />;
  }

  if (statusQuery.isError) {
    return (
      <span className="ml-2">
        <ErrorRetry
          onRetry={() => statusQuery.refetch()}
          label="Err."
          className="text-xs"
        />
      </span>
    );
  }

  return (
    <span className="ml-2 font-semibold">{statusQuery.data?.body?.title}</span>
  );
};
