import {
  bigint,
  bigserial,
  boolean,
  customType,
  index,
  integer,
  json,
  jsonb,
  pgEnum,
  pgTable,
  primaryKey,
  text,
  timestamp,
  uniqueIndex,
  uuid,
  varchar,
} from "drizzle-orm/pg-core";

export const testStatusGroups = pgTable("test_status_groups", {
  id: varchar("id", { length: 4 }).primaryKey(),
  title: varchar("title", { length: 256 }).notNull(),
  createdTimestamp: timestamp("created_timestamp", {
    withTimezone: false,
    mode: "date",
  }).notNull(),
  color: varchar("color", { length: 7 }).notNull(),
});

export const testStatuses = pgTable("test_statuses", {
  id: varchar("id", { length: 4 }).primaryKey(),
  title: varchar("title", { length: 256 }).notNull(),
  createdTimestamp: timestamp("created_timestamp", {
    withTimezone: false,
    mode: "date",
  }).notNull(),
  groupId: varchar("group_id")
    .references(() => testStatusGroups.id)
    .notNull(),
  color: varchar("color", { length: 7 }).notNull(),
});

/**
 * How a code language splits a path and prints arguments.
 * Shipped rows are seeded. Users add further rows through the API.
 */
export const codeLanguages = pgTable("code_languages", {
  id: varchar("id", { length: 32 }).primaryKey(),
  label: varchar("label", { length: 64 }).notNull(),
  separators: json("separators").$type<string[]>().notNull(),
  fallbackSeparators: json("fallback_separators").$type<string[]>().notNull(),
  titleSeparator: varchar("title_separator", { length: 16 }),
  headSeparator: varchar("head_separator", { length: 16 }).notNull(),
  pathSeparator: varchar("path_separator", { length: 16 }).notNull(),
  afterFileSeparator: varchar("after_file_separator", { length: 16 }),
  fileExtensions: json("file_extensions").$type<string[]>().notNull(),
  methodRule: varchar("method_rule", { length: 16 }).notNull(),
  stripCalls: boolean("strip_calls").notNull(),
  stripIndexes: boolean("strip_indexes").notNull(),
  parameterStyle: varchar("parameter_style", { length: 16 }).notNull(),
  pytestMarkers: json("pytest_markers").$type<string[]>().notNull(),
  nullLiteral: varchar("null_literal", { length: 16 }).notNull(),
  trueLiteral: varchar("true_literal", { length: 16 }).notNull(),
  falseLiteral: varchar("false_literal", { length: 16 }).notNull(),
  /** True for a language inserted from the product catalog. User-added languages are false. */
  builtin: boolean("builtin").notNull().default(false),
  createdTimestamp: timestamp("created_timestamp", {
    withTimezone: false,
    mode: "date",
  }).notNull(),
});

export const launches = pgTable("launches", {
  id: uuid("id").primaryKey(),
  name: varchar("name", { length: 256 }).notNull(),
  arguments: text("arguments"),
  startedTimestamp: timestamp("started_timestamp", {
    withTimezone: false,
    mode: "date",
  }).notNull(),
  finishedTimestamp: timestamp("finished_timestamp", {
    withTimezone: false,
    mode: "date",
  }),
});

/**
 * Custom key=value labels on a launch.
 * An empty `key` is the tag analog (value-only).
 */
export const launchAttributes = pgTable(
  "launch_attributes",
  {
    id: bigserial("id", { mode: "number" }).primaryKey(),
    launchId: uuid("launch_id")
      .references(() => launches.id, { onDelete: "cascade" })
      .notNull(),
    key: varchar("key", { length: 256 }).notNull().default(""),
    value: varchar("value", { length: 256 }).notNull(),
  },
  (table) => [
    index("launch_attributes_launch_id_idx").on(table.launchId),
    index("launch_attributes_key_value_idx").on(table.key, table.value),
    uniqueIndex("launch_attributes_unique_idx").on(
      table.launchId,
      table.key,
      table.value,
    ),
  ],
);

export const testEntityTypes = pgEnum("test_entity_types", [
  "beforeTest",
  "test",
  "afterTest",
]);

export const testEntities = pgTable(
  "test_entities",
  {
    //TODO: Indexed cascade deletes; revisit if large datasets show delete latency issues.
    launchId: uuid("launch_id")
      .references(() => launches.id, { onDelete: "cascade" })
      .notNull(),
    id: uuid("id").primaryKey(),
    entityType: testEntityTypes("entity_type").notNull(),
    name: varchar("name", { length: 256 }).notNull(),
    parameters:
      json("parameters").$type<
        { name: string; type: string; value: string | null }[]
      >(),
    externalParameters:
      json("external_parameters").$type<
        { name: string; type: string; value: string | null }[]
      >(),
    startedTimestamp: timestamp("started_timestamp", {
      withTimezone: false,
      mode: "date",
    }).notNull(),
    finishedTimestamp: timestamp("finished_timestamp", {
      withTimezone: false,
      mode: "date",
    }),
    statusId: varchar("status_id").references(() => testStatuses.id),
    testCaseId: uuid("test_case_id").notNull(),
    parametersHash: uuid("parameters_hash").notNull(),
    externalParametersHash: uuid("external_parameters_hash").notNull(),
    behavior: varchar("behavior", { length: 1024 }).notNull().default(""),
    /**
     * Id from `code_languages`. Empty when the test has no code location.
     * Not a foreign key: the empty string means "no language".
     */
    language: varchar("language", { length: 32 }).notNull().default(""),
    /** Original codeRef as sent. Empty when the test has no code location. */
    codeRef: varchar("code_ref", { length: 2048 }).notNull().default(""),
    /** Canonical parent of the codeRef (segments before the test method), joined by `/`. */
    codeRefParent: varchar("code_ref_parent", { length: 2048 })
      .notNull()
      .default(""),
    /** Leaf label in the packages tree. Usual name for the test method. */
    testMethod: varchar("test_method", { length: 1024 }).notNull().default(""),
  },
  (table) => [
    index("test_entities_launch_id_idx").on(table.launchId),
    index("test_entities_behavior_idx").on(table.behavior),
    index("test_entities_code_ref_parent_idx").on(table.codeRefParent),
  ],
);

/**
 * Custom key=value labels on a test entity.
 * An empty `key` is the tag analog (value-only).
 */
export const testEntityAttributes = pgTable(
  "test_entity_attributes",
  {
    id: bigserial("id", { mode: "number" }).primaryKey(),
    testId: uuid("test_id")
      .references(() => testEntities.id, { onDelete: "cascade" })
      .notNull(),
    key: varchar("key", { length: 256 }).notNull().default(""),
    value: varchar("value", { length: 256 }).notNull(),
  },
  (table) => [
    index("test_entity_attributes_test_id_idx").on(table.testId),
    index("test_entity_attributes_key_value_idx").on(table.key, table.value),
    uniqueIndex("test_entity_attributes_unique_idx").on(
      table.testId,
      table.key,
      table.value,
    ),
  ],
);

export const testEntitySteps = pgTable(
  "test_entity_steps",
  {
    testId: uuid("test_id")
      .references(() => testEntities.id, { onDelete: "cascade" })
      .notNull(),
    id: uuid("id").primaryKey(),
    name: varchar("name", { length: 256 }).notNull(),
    startedTimestamp: timestamp("started_timestamp", {
      withTimezone: false,
      mode: "date",
    }).notNull(),
    finishedTimestamp: timestamp("finished_timestamp", {
      withTimezone: false,
      mode: "date",
    }),
    isSuccessful: boolean("is_successful"),
    thread: varchar("thread", { length: 256 }),
    process: varchar("process", { length: 256 }),
  },
  (table) => [index("test_entity_steps_test_id_idx").on(table.testId)],
);

export const issueReportStatuses = pgEnum("issue_report_statuses", [
  "reproduced",
  "notReproduced",
  "unknown",
]);

export const issueSeverities = pgEnum("issue_severities", [
  "blocker",
  "critical",
  "normal",
  "minor",
  "trivial",
]);

/**
 * A tracker issue (for example a Jira key). One row per key on this instance.
 */
export const issues = pgTable("issues", {
  id: varchar("id", { length: 256 }).primaryKey(),
  name: varchar("name", { length: 256 }).notNull(),
  url: varchar("url", { length: 2048 }).notNull(),
  description: text("description"),
  severity: issueSeverities("severity"),
  closedTimestamp: timestamp("closed_timestamp", {
    withTimezone: false,
    mode: "date",
  }),
  updatedTimestamp: timestamp("updated_timestamp", {
    withTimezone: false,
    mode: "date",
  }).notNull(),
  createdTimestamp: timestamp("created_timestamp", {
    withTimezone: false,
    mode: "date",
  }).notNull(),
});

/**
 * One test's status for an issue. At most one row per test and issue.
 */
export const testIssues = pgTable(
  "test_issues",
  {
    id: uuid("id").primaryKey(),
    issueId: varchar("issue_id", { length: 256 })
      .references(() => issues.id, { onDelete: "cascade" })
      .notNull(),
    testId: uuid("test_id")
      .references(() => testEntities.id, { onDelete: "cascade" })
      .notNull(),
    status: issueReportStatuses("status").notNull(),
  },
  (table) => [
    uniqueIndex("test_issues_test_id_issue_id_idx").on(
      table.testId,
      table.issueId,
    ),
    index("test_issues_issue_id_status_idx").on(table.issueId, table.status),
    index("test_issues_test_id_idx").on(table.testId),
  ],
);

/**
 * An assertion or exception on a test, or on one of its steps.
 */
export const testErrors = pgTable(
  "test_errors",
  {
    id: uuid("id").primaryKey(),
    testId: uuid("test_id")
      .references(() => testEntities.id, { onDelete: "cascade" })
      .notNull(),
    stepId: uuid("step_id").references(() => testEntitySteps.id, {
      onDelete: "cascade",
    }),
    name: varchar("name", { length: 256 }).notNull(),
    message: text("message").notNull(),
    createdTimestamp: timestamp("created_timestamp", {
      withTimezone: false,
      mode: "date",
    }).notNull(),
  },
  (table) => [
    index("test_errors_test_id_created_timestamp_idx").on(
      table.testId,
      table.createdTimestamp,
    ),
    index("test_errors_step_id_created_timestamp_idx").on(
      table.stepId,
      table.createdTimestamp,
    ),
  ],
);

/**
 * Declared JSON Schema contract for test artifacts.
 * Catalog starts empty; teams create types for concrete uses.
 */
export const artifactTypes = pgTable("artifact_types", {
  id: varchar("id", { length: 32 }).primaryKey(),
  title: varchar("title", { length: 256 }).notNull(),
  schema: jsonb("schema").$type<Record<string, unknown>>().notNull(),
  createdTimestamp: timestamp("created_timestamp", {
    withTimezone: false,
    mode: "date",
  }).notNull(),
});

/**
 * Typed JSON measurement attached to a test entity.
 * Repeats with the same type and name are allowed; plugins average them.
 */
export const testArtifacts = pgTable(
  "test_artifacts",
  {
    id: uuid("id").primaryKey(),
    testId: uuid("test_id")
      .references(() => testEntities.id, { onDelete: "cascade" })
      .notNull(),
    typeId: varchar("type_id", { length: 32 })
      .references(() => artifactTypes.id)
      .notNull(),
    name: varchar("name", { length: 256 }).notNull(),
    payload: jsonb("payload").$type<Record<string, unknown>>().notNull(),
    createdTimestamp: timestamp("created_timestamp", {
      withTimezone: false,
      mode: "date",
    }).notNull(),
  },
  (table) => [
    index("test_artifacts_test_id_idx").on(table.testId),
    index("test_artifacts_type_id_created_timestamp_idx").on(
      table.typeId,
      table.createdTimestamp,
    ),
  ],
);

/**
 * Custom key=value labels on a test artifact.
 * An empty `key` is the tag analog (value-only).
 */
export const testArtifactAttributes = pgTable(
  "test_artifact_attributes",
  {
    id: bigserial("id", { mode: "number" }).primaryKey(),
    artifactId: uuid("artifact_id")
      .references(() => testArtifacts.id, { onDelete: "cascade" })
      .notNull(),
    key: varchar("key", { length: 256 }).notNull().default(""),
    value: varchar("value", { length: 256 }).notNull(),
  },
  (table) => [
    index("test_artifact_attributes_artifact_id_idx").on(table.artifactId),
    index("test_artifact_attributes_key_value_idx").on(table.key, table.value),
    uniqueIndex("test_artifact_attributes_unique_idx").on(
      table.artifactId,
      table.key,
      table.value,
    ),
  ],
);

/**
 * Driver-owned catalog of attachment storage backends (synced from code).
 */
export const attachmentStorageTypes = pgTable("attachment_storage_types", {
  id: varchar("id", { length: 32 }).primaryKey(),
  title: varchar("title", { length: 256 }).notNull(),
  settingsSchema: jsonb("settings_schema")
    .$type<Record<string, unknown>>()
    .notNull(),
  createdTimestamp: timestamp("created_timestamp", {
    withTimezone: false,
    mode: "date",
  }).notNull(),
});

/**
 * Configured storage instances. Writes pick among enabled rows by priority.
 */
export const attachmentStorages = pgTable(
  "attachment_storages",
  {
    id: varchar("id", { length: 64 }).primaryKey(),
    typeId: varchar("type_id", { length: 32 })
      .references(() => attachmentStorageTypes.id)
      .notNull(),
    settings: jsonb("settings").$type<Record<string, unknown>>().notNull(),
    maxUploadBytes: bigint("max_upload_bytes", { mode: "number" }).notNull(),
    enabled: boolean("enabled").notNull(),
    priority: integer("priority").notNull(),
    skipOnError: boolean("skip_on_error").notNull(),
    updatedTimestamp: timestamp("updated_timestamp", {
      withTimezone: false,
      mode: "date",
    }).notNull(),
  },
  (table) => [
    index("attachment_storages_enabled_priority_idx").on(
      table.enabled,
      table.priority,
      table.id,
    ),
  ],
);

/**
 * Opaque file attached to a test entity; bytes live in the referenced storage.
 */
export const testAttachments = pgTable(
  "test_attachments",
  {
    id: uuid("id").primaryKey(),
    testId: uuid("test_id")
      .references(() => testEntities.id, { onDelete: "cascade" })
      .notNull(),
    name: varchar("name", { length: 256 }).notNull(),
    contentType: varchar("content_type", { length: 256 }).notNull(),
    sizeBytes: bigint("size_bytes", { mode: "number" }).notNull(),
    storageId: varchar("storage_id", { length: 64 })
      .references(() => attachmentStorages.id)
      .notNull(),
    storageKey: varchar("storage_key", { length: 512 }).notNull(),
    createdTimestamp: timestamp("created_timestamp", {
      withTimezone: false,
      mode: "date",
    }).notNull(),
  },
  (table) => [
    index("test_attachments_test_id_idx").on(table.testId),
    index("test_attachments_storage_id_idx").on(table.storageId),
  ],
);

export const dashboardWidgetCalculationStatuses = pgEnum(
  "dashboard_widget_calculation_statuses",
  ["idle", "pending", "running", "ready", "failed"],
);

const bytea = customType<{ data: Buffer; driverData: Buffer }>({
  dataType: () => "bytea",
});

export const pluginSources = pgEnum("plugin_sources", ["default", "uploaded"]);

/**
 * Lifecycle state. `installing`, `upgrading` and `uninstalling` mean a
 * background job owns the plugin; `uninstalled` is kept only for default
 * plugins so they are not reinstalled on the next start.
 */
export const pluginStates = pgEnum("plugin_states", [
  "installing",
  "upgrading",
  "installed",
  "failed",
  "uninstalling",
  "uninstalled",
]);

/**
 * Installed plugins. The row describes the active version; `targetVersion`
 * is the version a running install or upgrade job is moving to.
 */
export const plugins = pgTable("plugins", {
  id: varchar("id", { length: 48 }).primaryKey(),
  name: varchar("name", { length: 256 }).notNull(),
  version: varchar("version", { length: 64 }).notNull(),
  apiVersion: integer("api_version").notNull(),
  description: text("description"),
  source: pluginSources("source").notNull(),
  state: pluginStates("state").notNull(),
  error: text("error"),
  targetVersion: varchar("target_version", { length: 64 }),
  installedTimestamp: timestamp("installed_timestamp", {
    withTimezone: false,
    mode: "date",
  }).notNull(),
  updatedTimestamp: timestamp("updated_timestamp", {
    withTimezone: false,
    mode: "date",
  }).notNull(),
  jobRequestedTimestamp: timestamp("job_requested_timestamp", {
    withTimezone: false,
    mode: "date",
  }),
});

/**
 * Uploaded plugin packages (zip). The service extracts them into a local
 * cache, so every service instance can load the same files.
 */
export const pluginArchives = pgTable(
  "plugin_archives",
  {
    pluginId: varchar("plugin_id", { length: 48 })
      .references(() => plugins.id, { onDelete: "cascade" })
      .notNull(),
    version: varchar("version", { length: 64 }).notNull(),
    archive: bytea("archive").notNull(),
    createdTimestamp: timestamp("created_timestamp", {
      withTimezone: false,
      mode: "date",
    }).notNull(),
  },
  (table) => [
    primaryKey({ columns: [table.pluginId, table.version] }),
  ],
);

/**
 * Catalog of dashboard widget kinds. Plugins register them on load.
 */
export const dashboardWidgetTypes = pgTable("dashboard_widget_types", {
  id: varchar("id", { length: 32 }).primaryKey(),
  pluginId: varchar("plugin_id", { length: 48 }).references(() => plugins.id, {
    onDelete: "cascade",
  }),
  title: varchar("title", { length: 256 }).notNull(),
  configSchema: jsonb("config_schema")
    .$type<Record<string, unknown>>()
    .notNull(),
  dataSchema: jsonb("data_schema")
    .$type<Record<string, unknown>>()
    .notNull(),
  createdTimestamp: timestamp("created_timestamp", {
    withTimezone: false,
    mode: "date",
  }).notNull(),
});

/**
 * Customizable reporting page with shared variables for its widgets.
 */
export const dashboards = pgTable("dashboards", {
  id: uuid("id").primaryKey(),
  title: varchar("title", { length: 256 }).notNull(),
  variables: jsonb("variables")
    .$type<Record<string, unknown>>()
    .notNull()
    .default({}),
  createdTimestamp: timestamp("created_timestamp", {
    withTimezone: false,
    mode: "date",
  }).notNull(),
  updatedTimestamp: timestamp("updated_timestamp", {
    withTimezone: false,
    mode: "date",
  }).notNull(),
});

/**
 * Placed widget instance on a dashboard with persisted calculation result.
 */
export const dashboardWidgets = pgTable(
  "dashboard_widgets",
  {
    id: uuid("id").primaryKey(),
    dashboardId: uuid("dashboard_id")
      .references(() => dashboards.id, { onDelete: "cascade" })
      .notNull(),
    typeId: varchar("type_id", { length: 32 })
      .references(() => dashboardWidgetTypes.id)
      .notNull(),
    title: varchar("title", { length: 256 }).notNull(),
    config: jsonb("config").$type<Record<string, unknown>>().notNull(),
    /** Gap-based order rank; lower = higher on the page. */
    priority: integer("priority").notNull(),
    layoutW: integer("layout_w").notNull(),
    layoutH: integer("layout_h").notNull(),
    disabled: boolean("disabled").notNull().default(false),
    calculationStatus: dashboardWidgetCalculationStatuses(
      "calculation_status",
    )
      .notNull()
      .default("idle"),
    createdTimestamp: timestamp("created_timestamp", {
      withTimezone: false,
      mode: "date",
    }).notNull(),
    calculationRequestedTimestamp: timestamp(
      "calculation_requested_timestamp",
      {
        withTimezone: false,
        mode: "date",
      },
    ),
    calculationStartedTimestamp: timestamp("calculation_started_timestamp", {
      withTimezone: false,
      mode: "date",
    }),
    calculatedTimestamp: timestamp("calculated_timestamp", {
      withTimezone: false,
      mode: "date",
    }),
    data: jsonb("data").$type<Record<string, unknown> | unknown[] | null>(),
    calculationError: text("calculation_error"),
  },
  (table) => [
    index("dashboard_widgets_dashboard_id_idx").on(table.dashboardId),
    index("dashboard_widgets_type_id_idx").on(table.typeId),
  ],
);

export const users = pgTable("users", {
  id: bigserial("id", { mode: "number" }).primaryKey(),
  email: varchar("email", { length: 256 }).notNull(),
  passwordHash: varchar("password_hash", { length: 256 }),
  name: varchar("name", { length: 256 }),
  isActive: boolean("is_active").notNull(),
  isEmailVerified: boolean("is_email_verified").notNull(),
  createdTimestamp: timestamp("created_timestamp", {
    withTimezone: false,
    mode: "date",
  }).notNull(),
  updatedTimestamp: timestamp("updated_timestamp", {
    withTimezone: false,
    mode: "date",
  }),
});

export const authProviders = pgTable("auth_providers", {
  id: bigserial("id", { mode: "number" }).primaryKey(),
  userId: bigint("user_id", { mode: "number" })
    .references(() => users.id)
    .notNull(),
  provider: varchar("provider", { length: 64 }).notNull(),
  providerId: varchar("provider_id", { length: 256 }).notNull(),
  profile: json("profile").$type<Record<string, unknown>>(),
  createdTimestamp: timestamp("created_timestamp", {
    withTimezone: false,
    mode: "date",
  }).notNull(),
  updatedTimestamp: timestamp("updated_timestamp", {
    withTimezone: false,
    mode: "date",
  }),
});

export const sessions = pgTable("sessions", {
  id: uuid("id").primaryKey(),
  userId: bigint("user_id", { mode: "number" })
    .references(() => users.id)
    .notNull(),
  tokenHash: varchar("token_hash", { length: 256 }).notNull(),
  expiresTimestamp: timestamp("expires_timestamp", {
    withTimezone: false,
    mode: "date",
  }),
  createdTimestamp: timestamp("created_timestamp", {
    withTimezone: false,
    mode: "date",
  }).notNull(),
  lastUsedTimestamp: timestamp("last_used_timestamp", {
    withTimezone: false,
    mode: "date",
  }),
});
