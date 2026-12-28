import {
  DEFAULT_ATTACHMENT_MAX_UPLOAD_BYTES,
  DEFAULT_ATTACHMENT_STORAGE_ID,
  DEFAULT_ATTACHMENT_STORAGE_PATH,
  DEFAULT_ATTACHMENT_STORAGE_TYPES,
  DEFAULT_CODE_LANGUAGES,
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
      createdTimestamp: new Date(),
      updatedTimestamp: new Date(),
    });
  }
  console.log("Seeding default attachment storage is finished.");

  // Widget types come from widget plugins, installed by widget-worker.
  // Withdrawn until the severity widget is implemented properly.
  await db
    .delete(dashboardWidgets)
    .where(eq(dashboardWidgets.typeId, "issue-severity-counts"));
  await db
    .delete(dashboardWidgetTypes)
    .where(eq(dashboardWidgetTypes.id, "issue-severity-counts"));

  console.log("Configuring report_reader and widget_worker roles.");
  const {
    rows: [database],
  } = await db.execute<{ name: string }>(
    sql`select current_database() as name`,
  );
  await configurePluginRoles(client, database!.name);
  console.log("Configuring report_reader and widget_worker roles is finished.");

  console.log("Ensuring plugin users.");
  await client.query(`
    SELECT core.ensure_plugin_user(id)
    FROM core.plugins
    WHERE state IN ('installing', 'installed', 'upgrading', 'uninstalling')
  `);
  console.log("Ensuring plugin users is finished.");

  await client.end();
};

/** Role and grant DDL has no Drizzle equivalent. */
const configurePluginRoles = async (client: pg.Client, database: string) => {
  const workerPassword =
    process.env["WIDGET_WORKER_DB_PASSWORD"]?.trim() || "widget_worker";
  const escapedPassword = client.escapeLiteral(workerPassword);
  const escapedDb = client.escapeIdentifier(database);

  await client.query(`
    REVOKE CREATE ON SCHEMA public FROM PUBLIC;

    DO $$
    BEGIN
      IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'report_reader') THEN
        CREATE ROLE report_reader NOLOGIN;
      END IF;
    END
    $$;

    GRANT USAGE ON SCHEMA report TO report_reader;
    GRANT SELECT ON ALL TABLES IN SCHEMA report TO report_reader;
    ALTER DEFAULT PRIVILEGES IN SCHEMA report GRANT SELECT ON TABLES TO report_reader;

    DO $$
    BEGIN
      IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'widget_worker') THEN
        CREATE ROLE widget_worker LOGIN CREATEROLE PASSWORD ${escapedPassword};
      ELSE
        ALTER ROLE widget_worker WITH LOGIN CREATEROLE PASSWORD ${escapedPassword};
      END IF;
    END
    $$;

    GRANT CREATE, CONNECT, TEMPORARY ON DATABASE ${escapedDb} TO widget_worker;
    GRANT report_reader TO widget_worker WITH ADMIN OPTION;

    GRANT USAGE ON SCHEMA report TO widget_worker;
    GRANT SELECT ON ALL TABLES IN SCHEMA report TO widget_worker;

    GRANT USAGE ON SCHEMA core TO widget_worker;
    GRANT SELECT, INSERT, UPDATE, DELETE
      ON TABLE core.plugins, core.plugin_archives, core.dashboard_widget_types
      TO widget_worker;
    GRANT SELECT, DELETE ON TABLE core.dashboard_widgets TO widget_worker;
    GRANT UPDATE (
      calculation_status,
      calculation_requested_timestamp,
      calculation_started_timestamp,
      calculated_timestamp,
      data,
      calculation_error,
      calculation_id
    ) ON TABLE core.dashboard_widgets TO widget_worker;
    GRANT SELECT, DELETE ON TABLE core.saved_filters TO widget_worker;
    GRANT UPDATE (is_published) ON TABLE core.saved_filters TO widget_worker;
    GRANT SELECT, UPDATE (updated_timestamp, updated_by_user_id) ON TABLE core.dashboards TO widget_worker;

    CREATE OR REPLACE FUNCTION core.ensure_plugin_user(p_plugin_id varchar)
    RETURNS bigint
    LANGUAGE plpgsql
    SECURITY DEFINER
    SET search_path = core, pg_temp
    AS $fn$
    DECLARE
      v_name varchar;
      v_user_id bigint;
    BEGIN
      SELECT name INTO v_name FROM plugins WHERE id = p_plugin_id;

      SELECT id INTO v_user_id
      FROM users
      WHERE type = 'plugin' AND plugin_id = p_plugin_id;

      IF v_user_id IS NULL THEN
        INSERT INTO users (
          type, email, password_hash, name, plugin_id,
          is_active, is_email_verified, created_timestamp
        ) VALUES (
          'plugin', NULL, NULL, COALESCE(v_name, p_plugin_id), p_plugin_id,
          true, true, NOW()
        )
        RETURNING id INTO v_user_id;
      ELSE
        UPDATE users
        SET
          is_active = true,
          name = COALESCE(v_name, name),
          updated_timestamp = NOW()
        WHERE id = v_user_id;
      END IF;

      IF v_name IS NOT NULL THEN
        UPDATE plugins SET user_id = v_user_id WHERE id = p_plugin_id;
      END IF;

      RETURN v_user_id;
    END;
    $fn$;

    CREATE OR REPLACE FUNCTION core.deactivate_plugin_user(p_plugin_id varchar)
    RETURNS void
    LANGUAGE plpgsql
    SECURITY DEFINER
    SET search_path = core, pg_temp
    AS $fn$
    DECLARE
      v_user_id bigint;
    BEGIN
      SELECT id INTO v_user_id
      FROM users
      WHERE type = 'plugin' AND plugin_id = p_plugin_id;

      IF v_user_id IS NULL THEN
        RETURN;
      END IF;

      DELETE FROM sessions WHERE user_id = v_user_id;
      UPDATE users
      SET is_active = false, updated_timestamp = NOW()
      WHERE id = v_user_id;
      UPDATE plugins SET user_id = NULL WHERE id = p_plugin_id;
    END;
    $fn$;

    REVOKE ALL ON FUNCTION core.ensure_plugin_user(varchar) FROM PUBLIC;
    REVOKE ALL ON FUNCTION core.deactivate_plugin_user(varchar) FROM PUBLIC;
    GRANT EXECUTE ON FUNCTION core.ensure_plugin_user(varchar) TO widget_worker;
    GRANT EXECUTE ON FUNCTION core.deactivate_plugin_user(varchar) TO widget_worker;
  `);
};

await seed(process.env["DB_URL"]!);

process.exit(0);
