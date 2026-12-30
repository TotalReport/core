import type { ComponentType } from "react";

/**
 * Contract version the host implements. A plugin declares the version it was
 * built against in `manifest.json` (`apiVersion`); the host refuses others.
 */
export const PLUGIN_API_VERSION = 1;

/** Lowercase id, also used for the plugin's Postgres schema and role name. */
export const PLUGIN_ID_PATTERN = /^[a-z][a-z0-9-]{0,47}$/;

/** Unique slug for a widget type across all installed plugins. */
export const WIDGET_TYPE_ID_PATTERN = /^[a-z][a-z0-9-]{0,31}$/;

/** Strict `major.minor.patch`. */
export const PLUGIN_VERSION_PATTERN = /^(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)$/;

/** Postgres schema and role name for a plugin (`plugin_<id_with_underscores>`). */
export const pluginSchemaName = (pluginId: string): string =>
  `plugin_${pluginId.replaceAll("-", "_")}`;

/** Undo a UI registration. Called by the host on unload when the plugin did not. */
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
// Domain shapes shared by widget plugins and host UI components.
// ---------------------------------------------------------------------------

export type EntityType = "setup" | "test" | "teardown";

/**
 * Deduping mode. `none` counts every entity; `testCaseId` keeps the latest per
 * test case; `params` also splits by parameters; `overall` also splits by
 * external parameters.
 */
export type Uniqueness = "none" | "testCaseId" | "params" | "overall";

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

// ---------------------------------------------------------------------------
// Server side: declarative default export of `server.js` (runs in widget-worker).
// ---------------------------------------------------------------------------

export interface PluginLogger {
  debug(message: string, details?: unknown): void;
  info(message: string, details?: unknown): void;
  warn(message: string, details?: unknown): void;
  error(message: string, details?: unknown): void;
}

/**
 * SQL access connected as the plugin's Postgres role (`search_path` is
 * `plugin_<id>, report`). Can read `report.*` views and read/write only its
 * own `plugin_<id>` schema.
 */
export interface PluginDatabase {
  /** The plugin's own Postgres schema (`plugin_<id>`). */
  readonly schema: string;
  query<Row = Record<string, unknown>>(
    sql: string,
    params?: readonly unknown[],
  ): Promise<Row[]>;
  transaction<T>(fn: (db: PluginDatabase) => Promise<T>): Promise<T>;
}

export interface PluginApiRequest {
  method?: string;
  body?: unknown;
  headers?: Record<string, string>;
}

export interface PluginApiResponse {
  status: number;
  body: unknown;
}

/**
 * HTTP access to the Total Report API as this plugin's user.
 * `path` must be a same-origin `/v1/...` path. The host attaches the credential.
 */
export interface PluginApi {
  request(path: string, init?: PluginApiRequest): Promise<PluginApiResponse>;
}

/** Passed to lifecycle hooks. Hooks must be safe to run again after a failure. */
export interface HookContext {
  pluginId: string;
  version: string;
  database: PluginDatabase;
  api: PluginApi;
  logger: PluginLogger;
  signal: AbortSignal;
}

export interface WidgetComputeContext extends HookContext {
  /** Widget being calculated. Saved filters created through `api` belong to this calculation. */
  widgetId: string;
  /** Widget config with dashboard variables already resolved. */
  config: JsonObject;
}

export interface WidgetTypeDefinition {
  title: string;
  configSchema: JsonSchema;
  dataSchema: JsonSchema;
  /** Produces the widget data stored with the widget and shown by the renderer. */
  compute(
    ctx: WidgetComputeContext,
  ): Promise<JsonObject | unknown[]> | JsonObject | unknown[];
}

export interface UpgradeInfo {
  fromVersion: string;
  toVersion: string;
}

export interface WidgetPlugin {
  /** Widget types keyed by unique `typeId` (matching {@link WIDGET_TYPE_ID_PATTERN}). */
  widgetTypes: Record<string, WidgetTypeDefinition>;
  /** Once, after migrations and widget type registration succeed on install. */
  onInstall?(ctx: HookContext): void | Promise<void>;
  /** Once per version change, after new migrations and widget types succeed. */
  onUpgrade?(ctx: HookContext, info: UpgradeInfo): void | Promise<void>;
  /** Once, before the plugin schema and role are dropped. */
  onUninstall?(ctx: HookContext): void | Promise<void>;
}

export const defineWidgetPlugin = <T extends WidgetPlugin>(plugin: T): T =>
  plugin;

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
    uniqueness?: "testCaseId" | "params" | "overall";
  };
}

/** Test filters a widget is configured with. Values may hold `${var}` placeholders. */
export interface TestFilter {
  entityTypes?: EntityType[];
  attributes?: AttributeFilter[];
  uniqueness?: Uniqueness;
}

export interface TestFilterBarProps {
  value: TestFilter;
  onChange(value: TestFilter): void;
  /** Uniqueness modes to offer. Omit to hide the uniqueness control. */
  uniquenessOptions?: Uniqueness[];
}

/** Host-rendered building blocks. Names are versioned with `apiVersion`. */
export interface PluginHostComponents {
  StatusCountsSection: ComponentType<StatusCountsSectionProps>;
  /** The filter bar of the Tests page (Add filter, chips, uniqueness). */
  TestFilterBar: ComponentType<TestFilterBarProps>;
}

export interface PluginHost {
  components: PluginHostComponents;
  /**
   * In-app navigation. `path` must be a same-origin path starting with `/`
   * (for example `/tests?statusIds=FL`).
   */
  navigate(path: string): void;
}

export interface UiContext {
  pluginId: string;
  version: string;
  host: PluginHost;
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
