import { getTableColumns, sql } from "drizzle-orm";
import {
  type AnyPgColumn,
  bigint,
  bigserial,
  boolean,
  check,
  customType,
  index,
  integer,
  json,
  jsonb,
  pgSchema,
  primaryKey,
  text,
  timestamp,
  uniqueIndex,
  uuid,
  varchar,
} from "drizzle-orm/pg-core";

export const core = pgSchema("core");

const bytea = customType<{ data: Buffer; driverData: Buffer }>({
  dataType: () => "bytea",
});

const createdTimestamp = () =>
  timestamp("created_timestamp", {
    withTimezone: false,
    mode: "date",
  })
    .notNull()
    .defaultNow();

const createdByUserId = () =>
  bigint("created_by_user_id", { mode: "number" }).references(
    (): AnyPgColumn => users.id,
    { onDelete: "restrict" },
  );

const updatedByUserId = () =>
  bigint("updated_by_user_id", { mode: "number" }).references(
    (): AnyPgColumn => users.id,
    { onDelete: "restrict" },
  );

export const testStatusGroups = core.table("test_status_groups", {
  id: varchar("id", { length: 4 }).primaryKey(),
  title: varchar("title", { length: 256 }).notNull(),
  createdTimestamp: timestamp("created_timestamp", {
    withTimezone: false,
    mode: "date",
  }).notNull(),
  color: varchar("color", { length: 7 }).notNull(),
});

export const testStatuses = core.table("test_statuses", {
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
export const codeLanguages = core.table("code_languages", {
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
  createdByUserId: createdByUserId(),
  updatedTimestamp: timestamp("updated_timestamp", {
    withTimezone: false,
    mode: "date",
  })
    .notNull()
    .defaultNow(),
  updatedByUserId: updatedByUserId(),
});

export const launches = core.table("launches", {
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
  createdTimestamp: createdTimestamp(),
  createdByUserId: createdByUserId().notNull(),
  updatedTimestamp: timestamp("updated_timestamp", {
    withTimezone: false,
    mode: "date",
  })
    .notNull()
    .defaultNow(),
  updatedByUserId: updatedByUserId().notNull(),
});

/**
 * Distinct custom key=value labels, shared by launches, tests, and artifacts.
 * An empty `key` is the tag analog (value-only).
 */
export const attributes = core.table(
  "attributes",
  {
    id: bigserial("id", { mode: "number" }).primaryKey(),
    key: varchar("key", { length: 256 }).notNull().default(""),
    value: varchar("value", { length: 256 }).notNull(),
  },
  (table) => [
    uniqueIndex("attributes_key_value_idx").on(table.key, table.value),
    index("attributes_lower_key_idx").on(sql`lower(${table.key})`),
    index("attributes_key_lower_value_idx").on(
      table.key,
      sql`lower(${table.value})`,
    ),
  ],
);

/** Attributes on a launch. */
export const launchAttributes = core.table(
  "launch_attributes",
  {
    id: bigserial("id", { mode: "number" }).primaryKey(),
    launchId: uuid("launch_id")
      .references(() => launches.id, { onDelete: "cascade" })
      .notNull(),
    attributeId: bigint("attribute_id", { mode: "number" })
      .references(() => attributes.id, { onDelete: "restrict" })
      .notNull(),
  },
  (table) => [
    uniqueIndex("launch_attributes_unique_idx").on(
      table.launchId,
      table.attributeId,
    ),
    index("launch_attributes_attribute_id_idx").on(table.attributeId),
  ],
);

export const testEntityTypes = core.enum("test_entity_types", [
  "setup",
  "test",
  "teardown",
]);

export type TestEntityType = (typeof testEntityTypes.enumValues)[number];

export const testEntities = core.table(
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
    externalParameters: json("external_parameters").$type<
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
    createdTimestamp: createdTimestamp(),
    createdByUserId: createdByUserId().notNull(),
    updatedTimestamp: timestamp("updated_timestamp", {
      withTimezone: false,
      mode: "date",
    })
      .notNull()
      .defaultNow(),
    updatedByUserId: updatedByUserId().notNull(),
  },
  (table) => [
    index("test_entities_launch_id_idx").on(table.launchId),
    index("test_entities_behavior_idx").on(table.behavior),
    index("test_entities_code_ref_parent_idx").on(table.codeRefParent),
  ],
);

/** Attributes on a test entity. */
export const testEntityAttributes = core.table(
  "test_entity_attributes",
  {
    id: bigserial("id", { mode: "number" }).primaryKey(),
    testId: uuid("test_id")
      .references(() => testEntities.id, { onDelete: "cascade" })
      .notNull(),
    attributeId: bigint("attribute_id", { mode: "number" })
      .references(() => attributes.id, { onDelete: "restrict" })
      .notNull(),
  },
  (table) => [
    uniqueIndex("test_entity_attributes_unique_idx").on(
      table.testId,
      table.attributeId,
    ),
    index("test_entity_attributes_attribute_id_idx").on(table.attributeId),
  ],
);

export const testEntitySteps = core.table(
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
    createdTimestamp: createdTimestamp(),
    createdByUserId: createdByUserId().notNull(),
    updatedTimestamp: timestamp("updated_timestamp", {
      withTimezone: false,
      mode: "date",
    })
      .notNull()
      .defaultNow(),
    updatedByUserId: updatedByUserId().notNull(),
  },
  (table) => [index("test_entity_steps_test_id_idx").on(table.testId)],
);

export const issueReportStatuses = core.enum("issue_report_statuses", [
  "reproduced",
  "notReproduced",
  "unknown",
]);

export const issueSeverities = core.enum("issue_severities", [
  "blocker",
  "critical",
  "normal",
  "minor",
  "trivial",
]);

/**
 * A tracker issue (for example a Jira key). One row per key on this instance.
 */
export const issues = core.table("issues", {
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
  createdByUserId: createdByUserId().notNull(),
  updatedByUserId: updatedByUserId().notNull(),
});

/**
 * One test's status for an issue. At most one row per test and issue.
 */
export const testIssues = core.table(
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
    createdTimestamp: createdTimestamp(),
    createdByUserId: createdByUserId().notNull(),
    updatedTimestamp: timestamp("updated_timestamp", {
      withTimezone: false,
      mode: "date",
    })
      .notNull()
      .defaultNow(),
    updatedByUserId: updatedByUserId().notNull(),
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
export const testErrors = core.table(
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
    createdByUserId: createdByUserId().notNull(),
    updatedTimestamp: timestamp("updated_timestamp", {
      withTimezone: false,
      mode: "date",
    })
      .notNull()
      .defaultNow(),
    updatedByUserId: updatedByUserId().notNull(),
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
export const artifactTypes = core.table("artifact_types", {
  id: varchar("id", { length: 32 }).primaryKey(),
  title: varchar("title", { length: 256 }).notNull(),
  schema: jsonb("schema").$type<Record<string, unknown>>().notNull(),
  createdTimestamp: timestamp("created_timestamp", {
    withTimezone: false,
    mode: "date",
  }).notNull(),
  createdByUserId: createdByUserId().notNull(),
  updatedTimestamp: timestamp("updated_timestamp", {
    withTimezone: false,
    mode: "date",
  })
    .notNull()
    .defaultNow(),
  updatedByUserId: updatedByUserId().notNull(),
});

/**
 * Typed JSON measurement attached to a test entity.
 * Repeats with the same type and name are allowed; plugins average them.
 */
export const testArtifacts = core.table(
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
    createdByUserId: createdByUserId().notNull(),
    updatedTimestamp: timestamp("updated_timestamp", {
      withTimezone: false,
      mode: "date",
    })
      .notNull()
      .defaultNow(),
    updatedByUserId: updatedByUserId().notNull(),
  },
  (table) => [
    index("test_artifacts_test_id_idx").on(table.testId),
    index("test_artifacts_type_id_created_timestamp_idx").on(
      table.typeId,
      table.createdTimestamp,
    ),
  ],
);

/** Attributes on a test artifact. */
export const testArtifactAttributes = core.table(
  "test_artifact_attributes",
  {
    id: bigserial("id", { mode: "number" }).primaryKey(),
    artifactId: uuid("artifact_id")
      .references(() => testArtifacts.id, { onDelete: "cascade" })
      .notNull(),
    attributeId: bigint("attribute_id", { mode: "number" })
      .references(() => attributes.id, { onDelete: "restrict" })
      .notNull(),
  },
  (table) => [
    uniqueIndex("test_artifact_attributes_unique_idx").on(
      table.artifactId,
      table.attributeId,
    ),
    index("test_artifact_attributes_attribute_id_idx").on(table.attributeId),
  ],
);

/**
 * Driver-owned catalog of attachment storage backends (synced from code).
 */
export const attachmentStorageTypes = core.table("attachment_storage_types", {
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
export const attachmentStorages = core.table(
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
    createdTimestamp: createdTimestamp(),
    createdByUserId: createdByUserId(),
    updatedByUserId: updatedByUserId(),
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
export const testAttachments = core.table(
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
    createdByUserId: createdByUserId().notNull(),
    updatedTimestamp: timestamp("updated_timestamp", {
      withTimezone: false,
      mode: "date",
    })
      .notNull()
      .defaultNow(),
    updatedByUserId: updatedByUserId().notNull(),
  },
  (table) => [
    index("test_attachments_test_id_idx").on(table.testId),
    index("test_attachments_storage_id_idx").on(table.storageId),
  ],
);

export const dashboardWidgetCalculationStatuses = core.enum(
  "dashboard_widget_calculation_statuses",
  ["idle", "pending", "running", "ready", "failed"],
);

export const pluginSources = core.enum("plugin_sources", [
  "default",
  "uploaded",
]);

/**
 * Lifecycle state. `installing`, `upgrading` and `uninstalling` mean a
 * background job in `widget-worker` owns the plugin; `uninstalled` is kept
 * only for default plugins so they are not reinstalled on the next start.
 */
export const pluginStates = core.enum("plugin_states", [
  "installing",
  "upgrading",
  "installed",
  "failed",
  "uninstalling",
  "uninstalled",
]);

/**
 * Installed widget plugins. The row describes the active version;
 * `targetVersion` is the version a running install or upgrade job is moving to.
 */
export const plugins = core.table("plugins", {
  id: varchar("id", { length: 48 }).primaryKey(),
  name: varchar("name", { length: 256 }).notNull(),
  version: varchar("version", { length: 64 }).notNull(),
  apiVersion: integer("api_version").notNull(),
  description: text("description"),
  source: pluginSources("source").notNull(),
  state: pluginStates("state").notNull(),
  error: text("error"),
  targetVersion: varchar("target_version", { length: 64 }),
  hasUi: boolean("has_ui").notNull().default(false),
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
  /**
   * Live pointer to the plugin user. `widget-worker` reads this to mint API
   * tokens without selecting `core.users`. The durable identity key is
   * `users.plugin_id`, which remains after an uploaded plugin row is deleted.
   */
  userId: bigint("user_id", { mode: "number" }).references(() => users.id),
  createdTimestamp: createdTimestamp(),
  createdByUserId: createdByUserId(),
  updatedByUserId: updatedByUserId(),
});

/**
 * Uploaded widget plugin packages (zip), extracted on demand by `widget-worker`
 * (for server execution) and `core-service` (for serving UI bundles).
 */
export const pluginArchives = core.table(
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
  (table) => [primaryKey({ columns: [table.pluginId, table.version] })],
);

/**
 * Catalog of dashboard widget kinds, registered by widget plugins on install/upgrade.
 */
export const dashboardWidgetTypes = core.table("dashboard_widget_types", {
  id: varchar("id", { length: 32 }).primaryKey(),
  pluginId: varchar("plugin_id", { length: 48 }).references(() => plugins.id, {
    onDelete: "cascade",
  }),
  title: varchar("title", { length: 256 }).notNull(),
  configSchema: jsonb("config_schema")
    .$type<Record<string, unknown>>()
    .notNull(),
  dataSchema: jsonb("data_schema").$type<Record<string, unknown>>().notNull(),
  createdTimestamp: timestamp("created_timestamp", {
    withTimezone: false,
    mode: "date",
  }).notNull(),
});

/**
 * Customizable reporting page with shared variables for its widgets.
 */
export const dashboards = core.table("dashboards", {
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
  createdByUserId: createdByUserId().notNull(),
  updatedByUserId: updatedByUserId(),
});

/**
 * Placed widget instance on a dashboard with persisted calculation result.
 */
export const dashboardWidgets = core.table(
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
    calculationStatus: dashboardWidgetCalculationStatuses("calculation_status")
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
    /** Identifies the latest claimed calculation, so a superseded one cannot publish. */
    calculationId: uuid("calculation_id"),
    createdByUserId: createdByUserId().notNull(),
    updatedTimestamp: timestamp("updated_timestamp", {
      withTimezone: false,
      mode: "date",
    })
      .notNull()
      .defaultNow(),
    updatedByUserId: updatedByUserId().notNull(),
  },
  (table) => [
    index("dashboard_widgets_dashboard_id_idx").on(table.dashboardId),
    index("dashboard_widgets_type_id_idx").on(table.typeId),
    index("dashboard_widgets_calculation_status_idx").on(
      table.calculationStatus,
      table.calculationRequestedTimestamp,
    ),
  ],
);

export type SavedFilterCriteria = {
  ids?: string[];
  "name~cnt"?: string;
  attributes?: { key?: string; value: string }[];
  launchAttributes?: { key?: string; value: string }[];
  entityTypes?: TestEntityType[];
  launchId?: string;
  issueId?: string;
  statusIds?: string[];
  testCaseId?: string;
  parametersHash?: string;
  externalParametersHash?: string;
  uniqueness?: "none" | "testCaseId" | "params" | "overall";
};

export type SavedLaunchFilterCriteria = {
  ids?: string[];
  "name~cnt"?: string;
  attributes?: { key?: string; value: string }[];
};

export type SavedIssueFilterCriteria = {
  ids?: string[];
  "name~cnt"?: string;
  closed?: boolean;
  severity?: (typeof issueSeverities.enumValues)[number];
  launchId?: string;
};

export const savedFilterTypes = core.enum("saved_filter_types", [
  "tests",
  "launches",
  "issues",
]);

export type SavedFilterType = (typeof savedFilterTypes.enumValues)[number];

export type SavedFilterCriteriaByType = {
  tests: SavedFilterCriteria;
  launches: SavedLaunchFilterCriteria;
  issues: SavedIssueFilterCriteria;
};

/**
 * Named filter for tests, launches, or issues. Criteria are evaluated on every read.
 * `ids` has no foreign key: deleted records simply no longer match.
 */
export const savedFilters = core.table(
  "saved_filters",
  {
    id: uuid("id").primaryKey(),
    name: varchar("name", { length: 256 }).notNull(),
    type: savedFilterTypes("type").notNull().default("tests"),
    filter: jsonb("filter")
      .$type<
        SavedFilterCriteria | SavedLaunchFilterCriteria | SavedIssueFilterCriteria
      >()
      .notNull(),
    /** Widget whose calculation created this filter. Null for standalone filters. */
    widgetId: uuid("widget_id").references(() => dashboardWidgets.id, {
      onDelete: "cascade",
    }),
    calculationId: uuid("calculation_id"),
    /** True once the widget calculation that created this filter has published its data. */
    isPublished: boolean("is_published").notNull().default(false),
    createdTimestamp: createdTimestamp(),
    createdByUserId: createdByUserId().notNull(),
    updatedTimestamp: timestamp("updated_timestamp", {
      withTimezone: false,
      mode: "date",
    })
      .notNull()
      .defaultNow(),
    updatedByUserId: updatedByUserId().notNull(),
  },
  (table) => [
    index("saved_filters_widget_id_idx").on(table.widgetId),
    index("saved_filters_created_by_user_id_idx").on(table.createdByUserId),
  ],
);

export const userTypes = core.enum("user_types", [
  "user",
  "plugin",
  "service_account",
]);

/**
 * Durable identity for people, plugin-owned API callers, and service accounts.
 * Rows are never hard-deleted so `createdByUserId` and `updatedByUserId` columns can keep resolving.
 */
export const users = core.table(
  "users",
  {
    id: bigserial("id", { mode: "number" }).primaryKey(),
    type: userTypes("type").notNull().default("user"),
    email: varchar("email", { length: 256 }),
    passwordHash: varchar("password_hash", { length: 256 }),
    name: varchar("name", { length: 256 }),
    /**
     * Plugin slug for `type = plugin`. Not a FK: uploaded uninstall deletes the
     * plugin row, and this user must remain for attribution.
     */
    pluginId: varchar("plugin_id", { length: 48 }),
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
  },
  (table) => [
    uniqueIndex("users_email_idx").on(table.email),
    uniqueIndex("users_plugin_id_idx").on(table.pluginId),
    check(
      "users_type_fields_chk",
      sql`(
        (${table.type} = 'user' AND ${table.email} IS NOT NULL AND ${table.pluginId} IS NULL)
        OR (${table.type} = 'plugin' AND ${table.email} IS NULL AND ${table.pluginId} IS NOT NULL)
        OR (${table.type} = 'service_account' AND ${table.email} IS NULL AND ${table.pluginId} IS NULL)
      )`,
    ),
  ],
);

export const authProviders = core.table("auth_providers", {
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

export const sessions = core.table("sessions", {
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

/**
 * Read-only reporting surface for widget plugins (granted to `report_reader`).
 * Never expose `sessions`, `auth_providers`, `plugin_archives`, or secret
 * columns here.
 */
export const report = pgSchema("report");

/** Enum columns are cast so roles without USAGE on `core` can compare them with text. */
const asText = (column: AnyPgColumn, name: string) =>
  sql<string>`${column}::text`.as(name);

export const reportTestStatusGroups = report
  .view("test_status_groups")
  .as((qb) =>
    qb.select(getTableColumns(testStatusGroups)).from(testStatusGroups),
  );

export const reportTestStatuses = report
  .view("test_statuses")
  .as((qb) => qb.select(getTableColumns(testStatuses)).from(testStatuses));

export const reportCodeLanguages = report
  .view("code_languages")
  .as((qb) => qb.select(getTableColumns(codeLanguages)).from(codeLanguages));

export const reportLaunches = report
  .view("launches")
  .as((qb) => qb.select(getTableColumns(launches)).from(launches));

export const reportAttributes = report
  .view("attributes")
  .as((qb) => qb.select(getTableColumns(attributes)).from(attributes));

export const reportLaunchAttributes = report
  .view("launch_attributes")
  .as((qb) =>
    qb.select(getTableColumns(launchAttributes)).from(launchAttributes),
  );

export const reportTestEntities = report.view("test_entities").as((qb) =>
  qb
    .select({
      ...getTableColumns(testEntities),
      entityType: asText(testEntities.entityType, "entity_type"),
    })
    .from(testEntities),
);

export const reportTestEntityAttributes = report
  .view("test_entity_attributes")
  .as((qb) =>
    qb.select(getTableColumns(testEntityAttributes)).from(testEntityAttributes),
  );

export const reportTestEntitySteps = report
  .view("test_entity_steps")
  .as((qb) =>
    qb.select(getTableColumns(testEntitySteps)).from(testEntitySteps),
  );

export const reportIssues = report.view("issues").as((qb) =>
  qb
    .select({
      ...getTableColumns(issues),
      severity: asText(issues.severity, "severity"),
    })
    .from(issues),
);

export const reportTestIssues = report.view("test_issues").as((qb) =>
  qb
    .select({
      ...getTableColumns(testIssues),
      status: asText(testIssues.status, "status"),
    })
    .from(testIssues),
);

export const reportTestErrors = report
  .view("test_errors")
  .as((qb) => qb.select(getTableColumns(testErrors)).from(testErrors));

export const reportArtifactTypes = report
  .view("artifact_types")
  .as((qb) => qb.select(getTableColumns(artifactTypes)).from(artifactTypes));

export const reportTestArtifacts = report
  .view("test_artifacts")
  .as((qb) => qb.select(getTableColumns(testArtifacts)).from(testArtifacts));

export const reportTestArtifactAttributes = report
  .view("test_artifact_attributes")
  .as((qb) =>
    qb
      .select(getTableColumns(testArtifactAttributes))
      .from(testArtifactAttributes),
  );

export const reportAttachmentStorageTypes = report
  .view("attachment_storage_types")
  .as((qb) =>
    qb
      .select(getTableColumns(attachmentStorageTypes))
      .from(attachmentStorageTypes),
  );

export const reportAttachmentStorages = report
  .view("attachment_storages")
  .as((qb) => {
    const { settings: _settings, ...columns } =
      getTableColumns(attachmentStorages);
    return qb.select(columns).from(attachmentStorages);
  });

export const reportTestAttachments = report
  .view("test_attachments")
  .as((qb) => {
    const { storageKey: _storageKey, ...columns } =
      getTableColumns(testAttachments);
    return qb.select(columns).from(testAttachments);
  });

export const reportPlugins = report.view("plugins").as((qb) =>
  qb
    .select({
      ...getTableColumns(plugins),
      source: asText(plugins.source, "source"),
      state: asText(plugins.state, "state"),
    })
    .from(plugins),
);

export const reportDashboardWidgetTypes = report
  .view("dashboard_widget_types")
  .as((qb) =>
    qb.select(getTableColumns(dashboardWidgetTypes)).from(dashboardWidgetTypes),
  );

export const reportDashboards = report
  .view("dashboards")
  .as((qb) => qb.select(getTableColumns(dashboards)).from(dashboards));

export const reportDashboardWidgets = report
  .view("dashboard_widgets")
  .as((qb) =>
    qb
      .select({
        ...getTableColumns(dashboardWidgets),
        calculationStatus: asText(
          dashboardWidgets.calculationStatus,
          "calculation_status",
        ),
      })
      .from(dashboardWidgets),
  );

export const reportSavedFilters = report
  .view("saved_filters")
  .as((qb) =>
    qb
      .select({
        ...getTableColumns(savedFilters),
        type: asText(savedFilters.type, "type"),
      })
      .from(savedFilters),
  );

export const reportUsers = report.view("users").as((qb) => {
  const {
    passwordHash: _passwordHash,
    type,
    ...columns
  } = getTableColumns(users);
  return qb
    .select({
      ...columns,
      type: asText(type, "type"),
    })
    .from(users);
});
