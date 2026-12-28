import { Loader2, Upload } from 'lucide-react';
import { type ChangeEvent, useRef, useState } from 'react';
import { Badge } from '@/components/ui/badge.js';
import { Button } from '@/components/ui/button.js';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog.js';
import { ErrorRetry } from '@/components/ui/error-retry.js';
import { Skeleton } from '@/components/ui/skeleton.js';
import { EntityAuditInline } from '@/containers/detail/entity-audit.js';
import {
  isPluginBusy,
  type Plugin,
  useFindPlugins,
  useInstallPlugin,
  usePluginUninstallImpact,
  useUninstallPlugin,
  useUploadPlugin,
} from '@/hooks/api/plugins/use-plugins.js';
import { mutationErrorMessage } from '@/lib/json-schema-validate.js';
import { usePluginUiError } from '@/plugins/plugins-provider.jsx';

export function PluginsList() {
  const query = useFindPlugins();
  const upload = useUploadPlugin();
  const fileInput = useRef<HTMLInputElement>(null);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [uninstallTarget, setUninstallTarget] = useState<Plugin | null>(null);

  const onFileSelected = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (file === undefined) {
      return;
    }
    setUploadError(null);
    try {
      await upload.mutateAsync({ body: { file } });
    } catch (error) {
      setUploadError(mutationErrorMessage(error));
    }
  };

  const plugins = query.data?.body.items;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Plugins</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Plugins add dashboard widgets. Upload a plugin package (.zip) to
            install it or to upgrade an installed plugin.
          </p>
        </div>
        <input
          ref={fileInput}
          type="file"
          accept=".zip,application/zip"
          className="hidden"
          aria-label="Plugin package"
          onChange={event => void onFileSelected(event)}
        />
        <Button
          type="button"
          disabled={upload.isPending}
          onClick={() => fileInput.current?.click()}
        >
          {upload.isPending ? <Loader2 className="animate-spin" /> : <Upload />}
          Upload plugin
        </Button>
      </div>
      {uploadError && (
        <p className="text-sm text-destructive" role="alert">
          {uploadError}
        </p>
      )}

      {query.isPending && (
        <div className="space-y-2">
          <Skeleton className="h-20 w-full" />
          <Skeleton className="h-20 w-full" />
        </div>
      )}
      {query.isError && (
        <ErrorRetry
          label="Plugins failed to load"
          onRetry={() => void query.refetch()}
        />
      )}
      {plugins !== undefined && plugins.length === 0 && (
        <p className="text-sm text-muted-foreground">No plugins installed.</p>
      )}
      {plugins !== undefined && plugins.length > 0 && (
        <ul className="divide-y rounded-lg border">
          {plugins.map(plugin => (
            <PluginRow
              key={plugin.id}
              plugin={plugin}
              onUninstall={() => setUninstallTarget(plugin)}
            />
          ))}
        </ul>
      )}

      <UninstallDialog
        plugin={uninstallTarget}
        onClose={() => setUninstallTarget(null)}
      />
    </div>
  );
}

function PluginRow({
  plugin,
  onUninstall,
}: {
  plugin: Plugin;
  onUninstall: () => void;
}) {
  const install = useInstallPlugin();
  const uiError = usePluginUiError(plugin.id);
  const [actionError, setActionError] = useState<string | null>(null);
  const busy = isPluginBusy(plugin);

  const runInstall = async () => {
    setActionError(null);
    try {
      await install.mutateAsync({ path: { id: plugin.id } });
    } catch (error) {
      setActionError(mutationErrorMessage(error));
    }
  };

  return (
    <li className="flex flex-wrap items-start gap-3 p-4">
      <div className="min-w-0 flex-1 space-y-1">
        <div className="flex flex-wrap items-center gap-2">
          <span className="font-medium">{plugin.name}</span>
          <span className="text-sm text-muted-foreground">
            {plugin.version}
          </span>
          {plugin.source === 'default' && (
            <Badge variant="secondary">Default</Badge>
          )}
          <PluginStateBadge plugin={plugin} />
        </div>
        {plugin.description && (
          <p className="text-sm text-muted-foreground">{plugin.description}</p>
        )}
        <p className="text-xs text-muted-foreground">{plugin.id}</p>
        <EntityAuditInline entity={plugin} />
        <PluginStateDetails plugin={plugin} />
        {uiError && (
          <p className="text-sm text-destructive">
            The plugin UI failed to load: {uiError}
          </p>
        )}
        {actionError && (
          <p className="text-sm text-destructive" role="alert">
            {actionError}
          </p>
        )}
      </div>
      <div className="flex shrink-0 items-center gap-2">
        {busy && (
          <Loader2
            className="size-4 animate-spin text-muted-foreground"
            aria-hidden
          />
        )}
        {plugin.state === 'failed' && (
          <Button
            type="button"
            size="sm"
            variant="outline"
            disabled={install.isPending}
            onClick={() => void runInstall()}
          >
            Retry
          </Button>
        )}
        {plugin.state === 'uninstalled' && (
          <Button
            type="button"
            size="sm"
            disabled={install.isPending}
            onClick={() => void runInstall()}
          >
            Install
          </Button>
        )}
        {(plugin.state === 'installed' || plugin.state === 'failed') && (
          <Button
            type="button"
            size="sm"
            variant="outline"
            onClick={onUninstall}
          >
            {plugin.state === 'failed' ? 'Remove' : 'Uninstall'}
          </Button>
        )}
      </div>
    </li>
  );
}

const STATE_LABELS: Record<Plugin['state'], string> = {
  installing: 'Installing',
  upgrading: 'Upgrading',
  installed: 'Installed',
  failed: 'Failed',
  uninstalling: 'Uninstalling',
  uninstalled: 'Not installed',
};

function PluginStateBadge({ plugin }: { plugin: Plugin }) {
  return (
    <Badge
      variant={
        plugin.state === 'failed'
          ? 'destructive'
          : plugin.state === 'installed'
            ? 'outline'
            : 'secondary'
      }
    >
      {STATE_LABELS[plugin.state]}
    </Badge>
  );
}

function PluginStateDetails({ plugin }: { plugin: Plugin }) {
  switch (plugin.state) {
    case 'installing':
      return (
        <p className="text-sm text-muted-foreground">
          Installing {plugin.targetVersion ?? plugin.version}. It becomes
          available when the installation finishes.
        </p>
      );
    case 'upgrading':
      return (
        <p className="text-sm text-muted-foreground">
          Upgrading to {plugin.targetVersion}. Version {plugin.version} stays
          active until the upgrade finishes.
        </p>
      );
    case 'uninstalling':
      return (
        <p className="text-sm text-muted-foreground">
          Its widgets are being removed from dashboards. The plugin is removed
          when that finishes.
        </p>
      );
    case 'failed':
      return (
        <p className="text-sm text-destructive">
          {plugin.error ?? 'The last operation failed.'}
        </p>
      );
    case 'uninstalled':
      return (
        <p className="text-sm text-muted-foreground">
          Bundled with Total Report. Install it again at any time.
        </p>
      );
    default:
      return plugin.error ? (
        <p className="text-sm text-destructive">{plugin.error}</p>
      ) : null;
  }
}

function UninstallDialog({
  plugin,
  onClose,
}: {
  plugin: Plugin | null;
  onClose: () => void;
}) {
  const impact = usePluginUninstallImpact(plugin?.id);
  const uninstall = useUninstallPlugin();
  const [error, setError] = useState<string | null>(null);
  const body = impact.data?.body;

  const confirm = async () => {
    if (plugin === null) {
      return;
    }
    setError(null);
    try {
      await uninstall.mutateAsync({ path: { id: plugin.id } });
      onClose();
    } catch (failure) {
      setError(mutationErrorMessage(failure));
    }
  };

  return (
    <Dialog
      open={plugin !== null}
      onOpenChange={open => {
        if (!open) {
          setError(null);
          onClose();
        }
      }}
    >
      <DialogContent>
        <DialogHeader>
          <DialogTitle>
            {plugin?.state === 'failed' ? 'Remove' : 'Uninstall'} {plugin?.name}
            ?
          </DialogTitle>
          <DialogDescription>
            Uninstalling runs in the background. The plugin and its data are
            removed when it finishes.
          </DialogDescription>
        </DialogHeader>
        <div className="space-y-2 text-sm">
          {impact.isPending && <Skeleton className="h-12 w-full" />}
          {impact.isError && (
            <ErrorRetry
              label="The impact failed to load"
              onRetry={() => void impact.refetch()}
            />
          )}
          {body !== undefined && body.widgetCount === 0 && (
            <p className="text-muted-foreground">
              No dashboard uses widgets of this plugin.
            </p>
          )}
          {body !== undefined && body.widgetCount > 0 && (
            <>
              <p>
                {body.widgetCount} widget{body.widgetCount === 1 ? '' : 's'}{' '}
                will be deleted from these dashboards:
              </p>
              <ul className="max-h-48 list-disc space-y-0.5 overflow-auto pl-5">
                {body.dashboards.map(dashboard => (
                  <li key={dashboard.id}>
                    {dashboard.title}{' '}
                    <span className="text-muted-foreground">
                      ({dashboard.widgetCount})
                    </span>
                  </li>
                ))}
              </ul>
            </>
          )}
          {error && (
            <p className="text-destructive" role="alert">
              {error}
            </p>
          )}
        </div>
        <DialogFooter>
          <Button type="button" variant="outline" onClick={onClose}>
            Cancel
          </Button>
          <Button
            type="button"
            variant="destructive"
            disabled={uninstall.isPending || impact.isPending}
            onClick={() => void confirm()}
          >
            {plugin?.state === 'failed' ? 'Remove' : 'Uninstall'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
