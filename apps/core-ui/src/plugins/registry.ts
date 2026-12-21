import type {
  Disposer,
  WidgetDefaults,
  WidgetEditorProps,
  WidgetRendererProps,
} from '@total-report/widget-plugin-api';
import { type ComponentType, useSyncExternalStore } from 'react';

type Registration<T> = { pluginId: string; value: T };

/**
 * UI registrations made by loaded plugins, keyed by widget type id.
 * The first registration wins; later ones for the same type are ignored.
 */
class Registry<T> {
  private items = new Map<string, Registration<T>>();
  private listeners = new Set<() => void>();
  private version = 0;

  register(pluginId: string, key: string, value: T): Disposer {
    if (this.items.has(key)) {
      console.warn(
        `Plugin "${pluginId}" registered "${key}" again; keeping the first registration.`,
      );
      return () => {};
    }
    const registration = { pluginId, value };
    this.items.set(key, registration);
    this.emit();
    return () => {
      if (this.items.get(key) === registration) {
        this.items.delete(key);
        this.emit();
      }
    };
  }

  get(key: string): T | undefined {
    return this.items.get(key)?.value;
  }

  subscribe = (listener: () => void) => {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  };

  getVersion = () => this.version;

  private emit() {
    this.version++;
    for (const listener of this.listeners) {
      listener();
    }
  }
}

export const widgetRenderers = new Registry<
  ComponentType<WidgetRendererProps>
>();
export const widgetEditors = new Registry<ComponentType<WidgetEditorProps>>();
export const widgetDefaults = new Registry<WidgetDefaults>();

const useRegistry = <T>(registry: Registry<T>, key: string): T | undefined => {
  useSyncExternalStore(registry.subscribe, registry.getVersion);
  return registry.get(key);
};

export const useWidgetRenderer = (typeId: string) =>
  useRegistry(widgetRenderers, typeId);

export const useWidgetEditor = (typeId: string) =>
  useRegistry(widgetEditors, typeId);
