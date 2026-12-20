import type { PluginDatabase } from "@total-report/plugin-api";
import type { PoolClient } from "pg";
import { pool } from "../db/setup.js";
import type { PluginMigration } from "./package.js";

const quoteIdentifier = (name: string): string =>
  `"${name.replaceAll('"', '""')}"`;

const inTransaction = async <T>(
  schema: string,
  fn: (client: PoolClient) => Promise<T>,
): Promise<T> => {
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    await client.query(`SET LOCAL search_path TO ${quoteIdentifier(schema)}`);
    const result = await fn(client);
    await client.query("COMMIT");
    return result;
  } catch (error) {
    await client.query("ROLLBACK").catch(() => undefined);
    throw error;
  } finally {
    client.release();
  }
};

const boundDatabase = (client: PoolClient): PluginDatabase => ({
  async query<Row>(sql: string, params?: readonly unknown[]) {
    const result = await client.query(sql, params as unknown[] | undefined);
    return result.rows as Row[];
  },
  // Already inside the outer transaction.
  async transaction<T>(fn: (db: PluginDatabase) => Promise<T>) {
    return fn(boundDatabase(client));
  },
});

/** SQL access with `search_path` set to the plugin schema. */
export const createPluginDatabase = (schema: string): PluginDatabase => ({
  async query<Row>(sql: string, params?: readonly unknown[]) {
    return inTransaction(schema, async (client) => {
      const result = await client.query(sql, params as unknown[] | undefined);
      return result.rows as Row[];
    });
  },
  async transaction<T>(fn: (db: PluginDatabase) => Promise<T>) {
    return inTransaction(schema, (client) => fn(boundDatabase(client)));
  },
});

/**
 * Creates the plugin schema and applies pending migrations in one
 * transaction. Applied migrations must not change or disappear.
 */
export const applyPluginMigrations = async (
  schema: string,
  migrations: PluginMigration[],
): Promise<string[]> => {
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    await client.query(`CREATE SCHEMA IF NOT EXISTS ${quoteIdentifier(schema)}`);
    await client.query(`SET LOCAL search_path TO ${quoteIdentifier(schema)}`);
    await client.query(
      `CREATE TABLE IF NOT EXISTS schema_migrations (
        name text PRIMARY KEY,
        checksum text NOT NULL,
        applied_timestamp timestamp NOT NULL DEFAULT now()
      )`,
    );
    const applied = new Map(
      (
        await client.query<{ name: string; checksum: string }>(
          "SELECT name, checksum FROM schema_migrations",
        )
      ).rows.map((row) => [row.name, row.checksum]),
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
        await client.query(migration.sql);
      } catch (error) {
        const message = error instanceof Error ? error.message : String(error);
        throw new Error(`Migration ${migration.name} failed: ${message}`);
      }
      await client.query(
        "INSERT INTO schema_migrations (name, checksum) VALUES ($1, $2)",
        [migration.name, migration.checksum],
      );
    }
    await client.query("COMMIT");
    return pending.map((item) => item.name);
  } catch (error) {
    await client.query("ROLLBACK").catch(() => undefined);
    throw error;
  } finally {
    client.release();
  }
};

export const pluginSchemaExists = async (schema: string): Promise<boolean> => {
  const result = await pool.query(
    "SELECT 1 FROM information_schema.schemata WHERE schema_name = $1",
    [schema],
  );
  return (result.rowCount ?? 0) > 0;
};

export const dropPluginSchema = async (schema: string): Promise<void> => {
  await pool.query(`DROP SCHEMA IF EXISTS ${quoteIdentifier(schema)} CASCADE`);
};
