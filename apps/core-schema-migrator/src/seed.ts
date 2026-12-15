import {
  DEFAULT_CODE_LANGUAGES,
  DEFAULT_TEST_STATUSES,
  TEST_STATUS_GROUPS,
} from "@total-report/core-schema/constants";
import {
  codeLanguages,
  testStatusGroups,
  testStatuses,
} from "@total-report/core-schema/schema";
import { sql } from "drizzle-orm";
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
};

await seed(process.env["DB_URL"]!);

process.exit(0);
