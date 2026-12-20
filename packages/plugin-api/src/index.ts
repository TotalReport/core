import type { ComponentType } from "react";

/**
 * Contract version the host implements. A plugin declares the version it was
 * built against in `manifest.json` (`apiVersion`); the host refuses others.
 */
export const PLUGIN_API_VERSION = 1;

/** Lowercase id, also used for the plugin's Postgres schema name. */
export const PLUGIN_ID_PATTERN = /^[a-z][a-z0-9-]{0,47}$/;

/** Strict `major.minor.patch`. */
export const PLUGIN_VERSION_PATTERN = /^(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)$/;

/** Postgres schema that holds the plugin's own tables. */
export const pluginSchemaName = (pluginId: string): string =>
  `plugin_${pluginId.replaceAll("-", "_")}`;

/** Undo a registration. Called by the host on unload when the plugin did not. */
export type Disposer = () => void;

export type JsonObject = Record<string, unknown>;
export type JsonSchema = Record<string, unknown>;

/** `manifest.json` at the root of the plugin package. */
export interface PluginManifest {
  id: string;
  name: string;
  version: string;
  apiVersion: number;
  description?: string;
}

// ---------------------------------------------------------------------------
// Domain shapes exposed to plugins (independent of the generated API client).
// ---------------------------------------------------------------------------

export type EntityType = "beforeTest" | "test" | "afterTest";

/**
 * Deduping mode. `none` counts every entity; `params` keeps the latest per
 * test case and parameters; `overall` also splits by external parameters.
 */
export type Uniqueness = "none" | "params" | "overall";

/** Attribute match. Omit `key` to match a tag (value-only attribute). */
export interface AttributeFilter {
  key?: string;
  value: string;
}

export interface TestStatusCount {
  entityType: EntityType;
  statusGroupId: string | null;
  statusId: string | null;
  count: number;
}

export interface TestCountsFilter {
  launchId?: string;
  entityTypes?: EntityType[];
  attributes?: AttributeFilter[];
  uniqueness?: Uniqueness;
}

/** Typed access to Total Report data. Runs with system rights. */
export interface PluginApiClient {
  tests: {
    countByStatus(filter?: TestCountsFilter): Promise<TestStatusCount[]>;
  };
}

/** Thrown by {@link PluginApiClient} methods when the API answers with an error. */
export class PluginApiError extends Error {
  constructor(
    message: string,
    readonly status: number,
    readonly body: unknown,
  ) {
    super(message);
    this.name = "PluginApiError";
  }
}

// ---------------------------------------------------------------------------
// Server side: default export of `server.js`.
// ---------------------------------------------------------------------------

export interface PluginLogger {
  debug(message: string, details?: unknown): void;
  info(message: string, details?: unknown): void;
  warn(message: string, details?: unknown): void;
  error(message: string, details?: unknown): void;
}

/**
 * SQL access scoped to the plugin schema (`search_path` is set to it).
 * Tables come from `migrations/NNNN_name.sql` in the plugin package.
 */
export interface PluginDatabase {
  query<Row = Record<string, unknown>>(
    sql: string,
    params?: readonly unknown[],
  ): Promise<Row[]>;
  transaction<T>(fn: (db: PluginDatabase) => Promise<T>): Promise<T>;
}

export interface WidgetComputeContext {
  /** Widget config with dashboard variables already resolved. */
  config: JsonObject;
}

export interface WidgetTypeDefinition {
  /** Unique across all plugins; same pattern as plugin ids, max 32 chars. */
  id: string;
  title: string;
  configSchema: JsonSchema;
  dataSchema: JsonSchema;
  /** Produces the widget data stored with the widget and shown by the renderer. */
  compute(ctx: WidgetComputeContext): Promise<JsonObject | unknown[]>;
}

/** Passed to the one-time hooks. Hooks must be safe to run again after a failure. */
export interface HookContext {
  pluginId: string;
  version: string;
  api: PluginApiClient;
  database: PluginDatabase;
  logger: PluginLogger;
}

export interface ServerContext extends HookContext {
  registerWidgetType(definition: WidgetTypeDefinition): Disposer;
}

export interface UpgradeInfo {
  fromVersion: string;
  toVersion: string;
}

export interface ServerPlugin {
  /** Every time the plugin is loaded: service start, install, upgrade. */
  onload(ctx: ServerContext): void | Promise<void>;
  /** Every time the plugin is unloaded. Registrations are disposed after it. */
  onunload?(): void | Promise<void>;
  /** Once, after the first successful load. */
  onInstall?(ctx: HookContext): void | Promise<void>;
  /** Once per version change, after the new version is loaded. */
  onUpgrade?(ctx: HookContext, info: UpgradeInfo): void | Promise<void>;
  /** Once, before the plugin schema is dropped. */
  onUninstall?(ctx: HookContext): void | Promise<void>;
}

export const definePlugin = <T extends ServerPlugin>(plugin: T): T => plugin;

// ---------------------------------------------------------------------------
// UI side: Module Federation remote that exposes `./plugin` (default export).
// ---------------------------------------------------------------------------

export interface WidgetView {
  id: string;
  typeId: string;
  title: string;
  config: JsonObject;
  /** Output of the widget type's `compute`. Never null when the renderer runs. */
  data: unknown;
  calculatedTimestamp?: string;
}

export interface WidgetRendererProps {
  widget: WidgetView;
  /** Dashboard variables, for resolving `${var}` placeholders in config. */
  variables: JsonObject;
}

export interface WidgetEditorProps {
  widgetId: string;
  config: JsonObject;
  onChange(config: JsonObject): void;
  invalid: boolean;
}

export interface WidgetDefaults {
  /** Initial title. Defaults to the widget type title. */
  title?: string;
  config: JsonObject;
  /** Width in 12-column units and height in rows. */
  layout?: { w: number; h: number };
}

export interface StatusCountsSectionProps {
  entityType: EntityType;
  counts: TestStatusCount[];
  /** Filters the counts were computed with; used for drill-down links. */
  filter?: {
    launchId?: string;
    attributes?: AttributeFilter[];
    uniqueness?: "params" | "overall";
  };
}

/** Host-rendered building blocks. Names are versioned with `apiVersion`. */
export interface PluginHostComponents {
  StatusCountsSection: ComponentType<StatusCountsSectionProps>;
}

export interface UiContext {
  pluginId: string;
  version: string;
  host: { components: PluginHostComponents };
  registerWidgetRenderer(
    typeId: string,
    component: ComponentType<WidgetRendererProps>,
  ): Disposer;
  /** Replaces the JSON config editor for the widget type. */
  registerWidgetEditor(
    typeId: string,
    component: ComponentType<WidgetEditorProps>,
  ): Disposer;
  registerWidgetDefaults(typeId: string, defaults: WidgetDefaults): Disposer;
}

export interface UiPlugin {
  onload(ctx: UiContext): void | Promise<void>;
  onunload?(): void;
}

export const defineUiPlugin = <T extends UiPlugin>(plugin: T): T => plugin;
