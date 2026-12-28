import type { AttachmentStorage } from '@total-report/core-contract/client';
import { useState } from 'react';
import { Button } from '@/components/ui/button.js';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card.js';
import ErrorRetry from '@/components/ui/error-retry.js';
import { Input } from '@/components/ui/input.js';
import { Label } from '@/components/ui/label.js';
import { Skeleton } from '@/components/ui/skeleton.jsx';
import { EntityAuditInline } from '@/containers/detail/entity-audit.js';
import { useFindAttachmentStorages } from '@/hooks/api/attachment-storages/use-find-attachment-storages.js';
import {
  useCreateAttachmentStorage,
  useDeleteAttachmentStorage,
  usePatchAttachmentStorage,
} from '@/hooks/api/attachment-storages/use-mutation-attachment-storages.js';

export const AttachmentStorageSettings = () => {
  const storagesQuery = useFindAttachmentStorages();
  const createStorage = useCreateAttachmentStorage();
  const patchStorage = usePatchAttachmentStorage();
  const deleteStorage = useDeleteAttachmentStorage();

  const [newId, setNewId] = useState('');
  const [newPath, setNewPath] = useState('/data/attachments');
  const [newMax, setNewMax] = useState('52428800');
  const [newPriority, setNewPriority] = useState('100');
  const [error, setError] = useState<string | null>(null);
  const [isAdding, setIsAdding] = useState(false);

  const items = storagesQuery.data?.body?.items ?? [];

  const onCreate = async () => {
    setError(null);
    try {
      await createStorage.mutateAsync({
        body: {
          id: newId.trim(),
          typeId: 'filesystem',
          settings: { path: newPath.trim() },
          maxUploadBytes: Number.parseInt(newMax, 10),
          enabled: true,
          priority: Number.parseInt(newPriority, 10),
          skipOnError: false,
        },
      });
      setNewId('');
      setIsAdding(false);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Failed to create storage.',
      );
    }
  };

  const onSave = async (storage: AttachmentStorage, draft: StorageDraft) => {
    setError(null);
    try {
      await patchStorage.mutateAsync({
        path: { id: storage.id },
        body: {
          settings: { path: draft.path },
          maxUploadBytes: draft.maxUploadBytes,
          enabled: draft.enabled,
          priority: draft.priority,
          skipOnError: draft.skipOnError,
        },
      });
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Failed to update storage.',
      );
    }
  };

  const onDelete = async (id: string) => {
    setError(null);
    try {
      await deleteStorage.mutateAsync({ path: { id } });
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Failed to delete storage (disable it if attachments still reference it).',
      );
    }
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle>Attachment storage</CardTitle>
        <CardDescription>
          Configure where attachment files are stored. Multiple enabled stores
          form a failover chain by priority (lower first). Disable a store to
          stop new writes while keeping existing files readable.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-6">
        {error ? <p className="text-sm text-destructive">{error}</p> : null}

        {storagesQuery.isPending ? (
          <Skeleton className="h-24 w-full" />
        ) : storagesQuery.isError ? (
          <ErrorRetry onRetry={() => storagesQuery.refetch()} />
        ) : (
          <ul className="space-y-4">
            {items.map(storage => (
              <StorageEditor
                key={storage.id}
                storage={storage}
                busy={patchStorage.isPending || deleteStorage.isPending}
                onSave={draft => onSave(storage, draft)}
                onDelete={() => onDelete(storage.id)}
              />
            ))}
          </ul>
        )}

        {!isAdding ? (
          <Button
            type="button"
            variant="outline"
            onClick={() => setIsAdding(true)}
          >
            Add filesystem storage
          </Button>
        ) : (
          <div className="space-y-3 border-t border-border pt-4">
            <p className="text-sm font-medium">Add filesystem storage</p>
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-1">
                <Label htmlFor="storage-id">Id</Label>
                <Input
                  id="storage-id"
                  value={newId}
                  onChange={event => setNewId(event.target.value)}
                  placeholder="reserve"
                />
              </div>
              <div className="space-y-1">
                <Label htmlFor="storage-path">Path</Label>
                <Input
                  id="storage-path"
                  value={newPath}
                  onChange={event => setNewPath(event.target.value)}
                />
              </div>
              <div className="space-y-1">
                <Label htmlFor="storage-max">Max upload bytes</Label>
                <Input
                  id="storage-max"
                  value={newMax}
                  onChange={event => setNewMax(event.target.value)}
                />
              </div>
              <div className="space-y-1">
                <Label htmlFor="storage-priority">Priority</Label>
                <Input
                  id="storage-priority"
                  value={newPriority}
                  onChange={event => setNewPriority(event.target.value)}
                />
              </div>
            </div>
            <div className="flex gap-2">
              <Button
                type="button"
                onClick={() => void onCreate()}
                disabled={createStorage.isPending || newId.trim().length === 0}
              >
                Create storage
              </Button>
              <Button
                type="button"
                variant="outline"
                onClick={() => setIsAdding(false)}
                disabled={createStorage.isPending}
              >
                Cancel
              </Button>
            </div>
          </div>
        )}
      </CardContent>
    </Card>
  );
};

type StorageDraft = {
  path: string;
  maxUploadBytes: number;
  enabled: boolean;
  priority: number;
  skipOnError: boolean;
};

const StorageEditor = ({
  storage,
  busy,
  onSave,
  onDelete,
}: {
  storage: AttachmentStorage;
  busy: boolean;
  onSave: (draft: StorageDraft) => void;
  onDelete: () => void;
}) => {
  const initialPath =
    typeof storage.settings.path === 'string' ? storage.settings.path : '';
  const [path, setPath] = useState(initialPath);
  const [maxUploadBytes, setMaxUploadBytes] = useState(
    String(storage.maxUploadBytes),
  );
  const [priority, setPriority] = useState(String(storage.priority));
  const [enabled, setEnabled] = useState(storage.enabled);
  const [skipOnError, setSkipOnError] = useState(storage.skipOnError);

  return (
    <li className="space-y-3 rounded border border-border p-3">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <div>
          <p className="font-medium">{storage.id}</p>
          <p className="text-sm text-muted-foreground">{storage.typeId}</p>
          <EntityAuditInline entity={storage} />
        </div>
        <Button
          type="button"
          variant="outline"
          size="sm"
          disabled={busy}
          onClick={onDelete}
        >
          Delete
        </Button>
      </div>
      <div className="grid gap-3 sm:grid-cols-2">
        <div className="space-y-1 sm:col-span-2">
          <Label>Path</Label>
          <Input value={path} onChange={event => setPath(event.target.value)} />
        </div>
        <div className="space-y-1">
          <Label>Max upload bytes</Label>
          <Input
            value={maxUploadBytes}
            onChange={event => setMaxUploadBytes(event.target.value)}
          />
        </div>
        <div className="space-y-1">
          <Label>Priority</Label>
          <Input
            value={priority}
            onChange={event => setPriority(event.target.value)}
          />
        </div>
      </div>
      <div className="flex flex-wrap gap-4 text-sm">
        <label className="flex items-center gap-2">
          <input
            type="checkbox"
            checked={enabled}
            onChange={event => setEnabled(event.target.checked)}
          />
          Enabled (writable)
        </label>
        <label className="flex items-center gap-2">
          <input
            type="checkbox"
            checked={skipOnError}
            onChange={event => setSkipOnError(event.target.checked)}
          />
          Skip on error
        </label>
      </div>
      <Button
        type="button"
        size="sm"
        disabled={busy}
        onClick={() =>
          onSave({
            path: path.trim(),
            maxUploadBytes: Number.parseInt(maxUploadBytes, 10),
            enabled,
            priority: Number.parseInt(priority, 10),
            skipOnError,
          })
        }
      >
        Save
      </Button>
    </li>
  );
};
