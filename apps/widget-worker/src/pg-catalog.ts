import { integer, pgSchema, text } from "drizzle-orm/pg-core";

// Postgres system views the worker reads. `.existing()` keeps them out of
// drizzle-kit migrations; they live here, not in `core-schema`, for the same reason.

export const schemata = pgSchema("information_schema")
  .view("schemata", { schemaName: text("schema_name").notNull() })
  .existing();

const pgCatalog = pgSchema("pg_catalog");

export const pgRoles = pgCatalog
  .view("pg_roles", { rolname: text("rolname").notNull() })
  .existing();

export const pgStatActivity = pgCatalog
  .view("pg_stat_activity", {
    pid: integer("pid").notNull(),
    usename: text("usename"),
  })
  .existing();
