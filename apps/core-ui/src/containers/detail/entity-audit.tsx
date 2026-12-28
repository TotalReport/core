import { format } from 'date-fns';
import {
  useFindUser,
  userDisplayName,
} from '@/hooks/api/users/use-find-user.js';
import { MetaField } from './meta-grid.js';

export type EntityAuditData = {
  createdTimestamp: string | Date;
  createdByUserId: number | null;
  updatedTimestamp: string | Date;
  updatedByUserId: number | null;
};

function UserName({ id }: { id: number }) {
  const query = useFindUser(id);
  if (query.isPending) return <span>…</span>;
  if (!query.data) return <span>{`User ${id}`}</span>;
  return <span>{userDisplayName(query.data)}</span>;
}

function formatTimestamp(value: string | Date) {
  return format(new Date(value), 'PPpp');
}

export function EntityAuditFields({ entity }: { entity: EntityAuditData }) {
  return (
    <>
      <MetaField label="Created">
        {formatTimestamp(entity.createdTimestamp)}
      </MetaField>
      {entity.createdByUserId != null && (
        <MetaField label="Creator">
          <UserName id={entity.createdByUserId} />
        </MetaField>
      )}
      <MetaField label="Updated">
        {formatTimestamp(entity.updatedTimestamp)}
      </MetaField>
      {entity.updatedByUserId != null && (
        <MetaField label="Updated by">
          <UserName id={entity.updatedByUserId} />
        </MetaField>
      )}
    </>
  );
}

export function EntityAuditInline({ entity }: { entity: EntityAuditData }) {
  return (
    <div className="flex flex-wrap items-center gap-x-3 gap-y-0.5 text-xs font-normal text-muted-foreground">
      <span>Created: {formatTimestamp(entity.createdTimestamp)}</span>
      {entity.createdByUserId != null && (
        <span>
          Creator: <UserName id={entity.createdByUserId} />
        </span>
      )}
      <span>Updated: {formatTimestamp(entity.updatedTimestamp)}</span>
      {entity.updatedByUserId != null && (
        <span>
          Updated by: <UserName id={entity.updatedByUserId} />
        </span>
      )}
    </div>
  );
}
