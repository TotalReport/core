import { useNavigate } from '@modern-js/runtime/router';
import { useQueryClient } from '@tanstack/react-query';
import type { Plugin } from '@total-report/core-contract/client';
import type {
  Disposer,
  PluginHost,
  UiContext,
  UiPlugin,
} from '@total-report/widget-plugin-api';
import { type ReactNode, useEffect, useRef, useSyncExternalStore } from 'react';
import { useFindPlugins } from '@/hooks/api/plugins/use-plugins.js';
import { CORE_SERVICE_BASE_URL } from '@/lib/api-client.js';
import { federation } from './federation.js';
import { hostComponents } from './host-components.jsx';
import { widgetDefaults, widgetEditors, widgetRenderers } from './registry.js';

const isInAppPath = (path: string): boolean =>
  path.startsWith('/') && !path.startsWith('//');

let navigateInApp = (path: string) => {
  if (isInAppPath(path)) {
    window.location.assign(path);
  }
};

const pluginHost: PluginHost = {
  components: hostComponents,
  navigate(path: string) {
    navigateInApp(path);
  },
};

type LoadedUi = { url: string; unload: () => void };

const loadedUis = new Map<string, LoadedUi>();

// Remote modules by manifest URL (one URL per plugin version). Re-registering
// an already loaded remote replays its old webpack chunks without their shared
// modules, so a reinstall of the same version reuses the module instead.
const remoteModules = new Map<string, UiPlugin>();

const loadRemoteModule = async (url: string): Promise<UiPlugin> => {
  const cached = remoteModules.get(url);
  if (cached !== undefined) {
    return cached;
  }
  // The remote's own name, so any Module Federation build tool works.
  const manifest = (await (await fetch(url)).json()) as { name?: unknown };
  if (typeof manifest.name !== 'string' || manifest.name.length === 0) {
    throw new Error('mf-manifest.json has no "name".');
  }
  federation.registerRemotes([{ name: manifest.name, entry: url }], {
    force: true,
  });
  const module = await federation.loadRemote<{ default?: UiPlugin }>(
    `${manifest.name}/plugin`,
  );
  const ui = module?.default;
  if (ui === undefined || typeof ui.onload !== 'function') {
    throw new Error(
      'The remote must expose "./plugin" with a default export that has onload(ctx).',
    );
  }
  remoteModules.set(url, ui);
  return ui;
};

// UI load errors by plugin id, shown on the Plugins page.
const loadErrors = new Map<string, string>();
const errorListeners = new Set<() => void>();
let errorsVersion = 0;
const setLoadError = (pluginId: string, message: string | undefined) => {
  if (message === undefined) {
    if (!loadErrors.delete(pluginId)) {
      return;
    }
  } else {
    loadErrors.set(pluginId, message);
  }
  errorsVersion++;
  for (const listener of errorListeners) {
    listener();
  }
};

export const usePluginUiError = (pluginId: string): string | undefined => {
  useSyncExternalStore(
    listener => {
      errorListeners.add(listener);
      return () => errorListeners.delete(listener);
    },
    () => errorsVersion,
  );
  return loadErrors.get(pluginId);
};

const loadUi = async (plugin: Plugin, url: string): Promise<LoadedUi> => {
  const ui = await loadRemoteModule(url);

  const disposers: Disposer[] = [];
  const track = (disposer: Disposer) => {
    disposers.push(disposer);
    return disposer;
  };
  const unload = () => {
    try {
      ui.onunload?.();
    } catch (error) {
      console.error(`Plugin "${plugin.id}" onunload failed`, error);
    }
    for (const dispose of disposers.splice(0)) {
      dispose();
    }
  };
  const ctx: UiContext = {
    pluginId: plugin.id,
    version: plugin.version,
    host: pluginHost,
    registerWidgetRenderer: (typeId, component) =>
      track(widgetRenderers.register(plugin.id, typeId, component)),
    registerWidgetEditor: (typeId, component) =>
      track(widgetEditors.register(plugin.id, typeId, component)),
    registerWidgetDefaults: (typeId, defaults) =>
      track(widgetDefaults.register(plugin.id, typeId, defaults)),
  };
  try {
    await ui.onload(ctx);
  } catch (error) {
    unload();
    throw error;
  }
  return { url, unload };
};

const syncUis = async (plugins: Plugin[]) => {
  const wanted = new Map<string, { plugin: Plugin; url: string }>();
  for (const plugin of plugins) {
    if (plugin.uiManifestUrl !== undefined) {
      wanted.set(plugin.id, {
        plugin,
        url: new URL(plugin.uiManifestUrl, CORE_SERVICE_BASE_URL).href,
      });
    }
  }

  for (const [id, loaded] of loadedUis) {
    if (wanted.get(id)?.url !== loaded.url) {
      loaded.unload();
      loadedUis.delete(id);
      setLoadError(id, undefined);
    }
  }

  for (const [id, { plugin, url }] of wanted) {
    if (loadedUis.has(id) || loadErrors.has(id)) {
      continue;
    }
    try {
      loadedUis.set(id, await loadUi(plugin, url));
    } catch (error) {
      console.error(`Loading the UI of plugin "${id}" failed`, error);
      setLoadError(id, error instanceof Error ? error.message : String(error));
    }
  }
};

let syncing = Promise.resolve();

/**
 * Keeps plugin UIs in step with `GET /v1/plugins`: loads new or upgraded
 * plugins and unloads removed ones without a page reload.
 */
export function PluginsProvider({ children }: { children: ReactNode }) {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const query = useFindPlugins();

  navigateInApp = path => {
    if (isInAppPath(path)) {
      void navigate(path);
    }
  };
  const plugins = query.data?.body.items;
  const signature = useRef<string | undefined>(undefined);

  useEffect(() => {
    if (plugins === undefined) {
      return;
    }
    syncing = syncing.then(() => syncUis(plugins));

    const next = plugins
      .map(plugin => `${plugin.id}@${plugin.version}:${plugin.state}`)
      .join(',');
    if (signature.current !== undefined && signature.current !== next) {
      // Jobs change widget types and may delete widgets.
      void queryClient.invalidateQueries({
        predicate: ({ queryKey }) => {
          const id = (queryKey[0] as { _id?: unknown } | undefined)?._id;
          return (
            id === 'findDashboardWidgetTypes' ||
            id === 'readDashboard' ||
            id === 'findDashboards'
          );
        },
      });
    }
    signature.current = next;
  }, [plugins, queryClient]);

  return <>{children}</>;
}
