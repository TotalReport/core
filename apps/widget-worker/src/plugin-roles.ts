import { randomBytes } from "node:crypto";
import { pluginSchemaName } from "@total-report/widget-plugin-api";
import { and, eq, ne, sql } from "drizzle-orm";
import { drizzle } from "drizzle-orm/node-postgres";
import { pgSchema, text, timestamp } from "drizzle-orm/pg-core";
import pg from "pg";
import { buildRoleConnectionString } from "./config.js";
import { db, pool } from "./db.js";
import type { PluginMigration } from "./package.js";
import { pgRoles, pgStatActivity, schemata } from "./pg-catalog.js";

const { Client } = pg;

const SAFE_ROLE_PATTERN = /^plugin_[a-z][a-z0-9_]{0,47}$/;

/** In-memory connection strings keyed by pluginId. */
const pluginCredentials = new Map<string, string>();

const assertSafeRole = (role: string): void => {
  if (!SAFE_ROLE_PATTERN.test(role)) {
    throw new Error(`Unsafe plugin role/schema identifier "${role}".`);
  }
};

const quoteIdent = (name: string): string => `"${name.replaceAll('"', '""')}"`;

/** Applied-migrations ledger inside each plugin's own schema. */
const schemaMigrationsTable = (schema: string) =>
  pgSchema(schema).table("schema_migrations", {
    name: text("name").primaryKey(),
    checksum: text("checksum").notNull(),
    appliedTimestamp: timestamp("applied_timestamp").notNull().defaultNow(),
  });

export const getPluginConnectionString = (
  pluginId: string,
): string | undefined => pluginCredentials.get(pluginId);

export const schemaExists = async (schema: string): Promise<boolean> => {
  const rows = await db
    .select({ schemaName: schemata.schemaName })
    .from(schemata)
    .where(eq(schemata.schemaName, schema))
    .limit(1);
  return rows.length > 0;
};

/**
 * Ensures the per-plugin Postgres role and schema exist, rotates the role's
 * password in memory, and returns its connection string.
 */
export const ensurePluginRoleAndSchema = async (
  pluginId: string,
): Promise<{
  schema: string;
  connectionString: string;
  schemaExisted: boolean;
}> => {
  const schema = pluginSchemaName(pluginId);
  assertSafeRole(schema);
  const ident = quoteIdent(schema);
  const password = randomBytes(24).toString("hex");

  const schemaExisted = await schemaExists(schema);
  const client = await pool.connect();
  try {
    const litRole = client.escapeLiteral(schema);
    const litPassword = client.escapeLiteral(password);
    // Role and schema DDL has no Drizzle equivalent.
    await client.query(`
      DO $$
      BEGIN
        IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = ${litRole}) THEN
          CREATE ROLE ${ident} LOGIN PASSWORD ${litPassword} CONNECTION LIMIT 8;
        ELSE
          ALTER ROLE ${ident} WITH LOGIN PASSWORD ${litPassword} CONNECTION LIMIT 8;
        END IF;
      END
      $$;
      GRANT ${ident} TO widget_worker WITH INHERIT FALSE, SET TRUE;
      GRANT report_reader TO ${ident};
      ALTER ROLE ${ident} SET search_path = ${ident}, report;
      ALTER ROLE ${ident} SET statement_timeout = '30s';
      ALTER ROLE ${ident} SET idle_in_transaction_session_timeout = '30s';
      CREATE SCHEMA IF NOT EXISTS ${ident} AUTHORIZATION ${ident};
    `);
  } finally {
    client.release();
  }

  const connectionString = buildRoleConnectionString(schema, password);
  pluginCredentials.set(pluginId, connectionString);
  return { schema, connectionString, schemaExisted };
};

/**
 * Applies pending SQL migrations connected **as the plugin's own role**, so
 * Postgres enforces that migrations can only touch `plugin_<id>` and read `report`.
 */
export const applyPluginMigrations = async (
  connectionString: string,
  schema: string,
  migrations: PluginMigration[],
): Promise<string[]> => {
  assertSafeRole(schema);
  const ident = quoteIdent(schema);
  const schemaMigrations = schemaMigrationsTable(schema);
  const client = new Client({ connectionString });
  await client.connect();
  try {
    return await drizzle(client).transaction(async (tx) => {
      await tx.execute(sql.raw(`SET LOCAL search_path TO ${ident}, report`));
      await tx.execute(
        sql.raw(`
          CREATE TABLE IF NOT EXISTS ${ident}.schema_migrations (
            name text PRIMARY KEY,
            checksum text NOT NULL,
            applied_timestamp timestamp NOT NULL DEFAULT now()
          )
        `),
      );
      const applied = new Map(
        (
          await tx
            .select({
              name: schemaMigrations.name,
              checksum: schemaMigrations.checksum,
            })
            .from(schemaMigrations)
        ).map((row) => [row.name, row.checksum]),
      );
      const byName = new Map(migrations.map((item) => [item.name, item]));
      for (const [name, checksum] of applied) {
        const current = byName.get(name);
        if (current === undefined) {
          throw new Error(
            `Migration ${name} was applied but is missing from the package.`,
          );
        }
        if (current.checksum !== checksum) {
          throw new Error(
            `Migration ${name} was changed after it was applied. Add a new migration instead.`,
          );
        }
      }
      const pending = migrations.filter((item) => !applied.has(item.name));
      for (const migration of pending) {
        try {
          await tx.execute(sql.raw(migration.sql));
        } catch (error) {
          const cause =
            error instanceof Error && error.cause instanceof Error
              ? error.cause
              : error;
          const message = cause instanceof Error ? cause.message : String(cause);
          throw new Error(`Migration ${migration.name} failed: ${message}`);
        }
        await tx
          .insert(schemaMigrations)
          .values({ name: migration.name, checksum: migration.checksum });
      }
      return pending.map((item) => item.name);
    });
  } finally {
    await client.end().catch(() => undefined);
  }
};

export const dropPluginRoleAndSchema = async (
  pluginId: string,
): Promise<void> => {
  pluginCredentials.delete(pluginId);
  const schema = pluginSchemaName(pluginId);
  assertSafeRole(schema);
  const ident = quoteIdent(schema);

  const client = await pool.connect();
  try {
    const session = drizzle(client);
    const roleExists =
      (
        await session
          .select({ rolname: pgRoles.rolname })
          .from(pgRoles)
          .where(eq(pgRoles.rolname, schema))
          .limit(1)
      ).length > 0;

    if (roleExists) {
      try {
        // Same connection: the plugin role may only terminate its own backends.
        await client.query(`SET ROLE ${ident}`);
        await session
          .select({
            terminated: sql`pg_terminate_backend(${pgStatActivity.pid})`,
          })
          .from(pgStatActivity)
          .where(
            and(
              eq(pgStatActivity.usename, schema),
              ne(pgStatActivity.pid, sql`pg_backend_pid()`),
            ),
          );
        await client.query(`DROP SCHEMA IF EXISTS ${ident} CASCADE`);
        await client.query(`DROP OWNED BY ${ident} CASCADE`);
      } finally {
        await client.query("RESET ROLE").catch(() => undefined);
      }
      await client.query(`DROP ROLE IF EXISTS ${ident}`);
    } else {
      await client.query(`DROP SCHEMA IF EXISTS ${ident} CASCADE`);
    }
  } finally {
    client.release();
  }
};
