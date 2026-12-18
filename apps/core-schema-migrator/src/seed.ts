import {
  DEFAULT_ATTACHMENT_MAX_UPLOAD_BYTES,
  DEFAULT_ATTACHMENT_STORAGE_ID,
  DEFAULT_ATTACHMENT_STORAGE_PATH,
  DEFAULT_ATTACHMENT_STORAGE_TYPES,
  DEFAULT_CODE_LANGUAGES,
  DEFAULT_DASHBOARD_WIDGET_TYPES,
  DEFAULT_TEST_STATUSES,
  TEST_STATUS_GROUPS,
} from "@total-report/core-schema/constants";
import {
  attachmentStorages,
  attachmentStorageTypes,
  codeLanguages,
  dashboardWidgets,
  dashboardWidgetTypes,
  testStatusGroups,
  testStatuses,
} from "@total-report/core-schema/schema";
import { eq, sql } from "drizzle-orm";
import { drizzle } from "drizzle-orm/node-postgres";
import pg from "pg";

const { Client } = pg;

const seed = async (url: string) => {
  const client = new Client({
    connectionString: url,
  });
  await client.connect();
  const db = drizzle(client);

  console.log("Seeding test status groups and statuses.");
  await db
    .insert(testStatusGroups)
    .values([
      {
        ...TEST_STATUS_GROUPS.PASSED_GROUP,
        createdTimestamp: new Date(),
      },
      {
        ...TEST_STATUS_GROUPS.FAILED_GROUP,
        createdTimestamp: new Date(),
      },
      {
        ...TEST_STATUS_GROUPS.SKIPPED_GROUP,
        createdTimestamp: new Date(),
      },
    ])
    .onConflictDoUpdate({
      target: testStatusGroups.id,
      set: { title: sql`excluded.title` },
    });

  console.log("Seeding test statuses groups is finished.");

  await db
    .insert(testStatuses)
    .values([
      {
        ...DEFAULT_TEST_STATUSES.PASSED,
        createdTimestamp: new Date(),
      },
      {
        ...DEFAULT_TEST_STATUSES.PASSED_WITH_WARNING,
        createdTimestamp: new Date(),
      },
      {
        ...DEFAULT_TEST_STATUSES.FAILED,
        createdTimestamp: new Date(),
      },
      {
        ...DEFAULT_TEST_STATUSES.PRODUCT_BUG,
        createdTimestamp: new Date(),
      },
      {
        ...DEFAULT_TEST_STATUSES.AUTOMATION_BUG,
        createdTimestamp: new Date(),
      },
      {
        ...DEFAULT_TEST_STATUSES.SYSTEM_ISSUE,
        createdTimestamp: new Date(),
      },
      {
        ...DEFAULT_TEST_STATUSES.NO_DEFECT,
        createdTimestamp: new Date(),
      },
      {
        ...DEFAULT_TEST_STATUSES.TO_INVESTIGATE,
        createdTimestamp: new Date(),
      },
      {
        ...DEFAULT_TEST_STATUSES.SKIPPED,
        createdTimestamp: new Date(),
      },
      {
        ...DEFAULT_TEST_STATUSES.ABORTED,
        createdTimestamp: new Date(),
      },
    ])
    .onConflictDoUpdate({
      target: testStatuses.id,
      set: { title: sql`excluded.title` },
    });

  console.log("Seeding test statuses is finished.");

  console.log("Seeding code languages.");
  await db
    .insert(codeLanguages)
    .values([
      {
        ...DEFAULT_CODE_LANGUAGES.JAVA,
        builtin: true,
        createdTimestamp: new Date(),
      },
      {
        ...DEFAULT_CODE_LANGUAGES.PYTHON,
        builtin: true,
        createdTimestamp: new Date(),
      },
      {
        ...DEFAULT_CODE_LANGUAGES.JAVASCRIPT,
        builtin: true,
        createdTimestamp: new Date(),
      },
      {
        ...DEFAULT_CODE_LANGUAGES.GO,
        builtin: true,
        createdTimestamp: new Date(),
      },
      {
        ...DEFAULT_CODE_LANGUAGES.RUST,
        builtin: true,
        createdTimestamp: new Date(),
      },
      {
        ...DEFAULT_CODE_LANGUAGES.C,
        builtin: true,
        createdTimestamp: new Date(),
      },
      {
        ...DEFAULT_CODE_LANGUAGES.CPP,
        builtin: true,
        createdTimestamp: new Date(),
      },
      {
        ...DEFAULT_CODE_LANGUAGES.DOTNET,
        builtin: true,
        createdTimestamp: new Date(),
      },
      {
        ...DEFAULT_CODE_LANGUAGES.KOTLIN,
        builtin: true,
        createdTimestamp: new Date(),
      },
      {
        ...DEFAULT_CODE_LANGUAGES.PHP,
        builtin: true,
        createdTimestamp: new Date(),
      },
      {
        ...DEFAULT_CODE_LANGUAGES.RUBY,
        builtin: true,
        createdTimestamp: new Date(),
      },
      {
        ...DEFAULT_CODE_LANGUAGES.SWIFT,
        builtin: true,
        createdTimestamp: new Date(),
      },
      {
        ...DEFAULT_CODE_LANGUAGES.SCALA,
        builtin: true,
        createdTimestamp: new Date(),
      },
      {
        ...DEFAULT_CODE_LANGUAGES.DART,
        builtin: true,
        createdTimestamp: new Date(),
      },
      {
        ...DEFAULT_CODE_LANGUAGES.ELIXIR,
        builtin: true,
        createdTimestamp: new Date(),
      },
    ])
    .onConflictDoUpdate({
      target: codeLanguages.id,
      set: { label: sql`excluded.label` },
    });
  console.log("Seeding code languages is finished.");

  console.log("Seeding attachment storage types.");
  const filesystemType = DEFAULT_ATTACHMENT_STORAGE_TYPES.FILESYSTEM;
  await db
    .insert(attachmentStorageTypes)
    .values({
      id: filesystemType.id,
      title: filesystemType.title,
      settingsSchema: filesystemType.settingsSchema,
      createdTimestamp: new Date(),
    })
    .onConflictDoUpdate({
      target: attachmentStorageTypes.id,
      set: {
        title: sql`excluded.title`,
        settingsSchema: sql`excluded.settings_schema`,
      },
    });
  console.log("Seeding attachment storage types is finished.");

  console.log("Seeding default attachment storage if absent.");
  const existingDefault = await db
    .select({ id: attachmentStorages.id })
    .from(attachmentStorages)
    .where(eq(attachmentStorages.id, DEFAULT_ATTACHMENT_STORAGE_ID))
    .limit(1);
  if (existingDefault.length === 0) {
    const path =
      process.env["STORAGE_PATH"]?.trim() || DEFAULT_ATTACHMENT_STORAGE_PATH;
    const maxUploadBytes = Number.parseInt(
      process.env["STORAGE_MAX_UPLOAD_BYTES"] ?? "",
      10,
    );
    await db.insert(attachmentStorages).values({
      id: DEFAULT_ATTACHMENT_STORAGE_ID,
      typeId: filesystemType.id,
      settings: { path },
      maxUploadBytes: Number.isFinite(maxUploadBytes)
        ? maxUploadBytes
        : DEFAULT_ATTACHMENT_MAX_UPLOAD_BYTES,
      enabled: true,
      priority: 100,
      skipOnError: false,
      updatedTimestamp: new Date(),
    });
  }
  console.log("Seeding default attachment storage is finished.");

  console.log("Seeding dashboard widget types.");
  const dashboardWidgetTypeValues = Object.values(
    DEFAULT_DASHBOARD_WIDGET_TYPES,
  ).map((widgetType) => ({
    id: widgetType.id,
    title: widgetType.title,
    configSchema: widgetType.configSchema,
    dataSchema: widgetType.dataSchema,
    createdTimestamp: new Date(),
  }));
  await db
    .insert(dashboardWidgetTypes)
    .values(dashboardWidgetTypeValues)
    .onConflictDoUpdate({
      target: dashboardWidgetTypes.id,
      set: {
        title: sql`excluded.title`,
        configSchema: sql`excluded.config_schema`,
        dataSchema: sql`excluded.data_schema`,
      },
    });
  // Withdrawn until the severity widget is implemented properly.
  await db
    .delete(dashboardWidgets)
    .where(eq(dashboardWidgets.typeId, "issue-severity-counts"));
  await db
    .delete(dashboardWidgetTypes)
    .where(eq(dashboardWidgetTypes.id, "issue-severity-counts"));
  console.log("Seeding dashboard widget types is finished.");
};

await seed(process.env["DB_URL"]!);

process.exit(0);
