import { type AnyColumn, type SQL, type SQLWrapper, sql } from "drizzle-orm";

/** `ORDER BY col DESC NULLS LAST` — not available on Drizzle's `desc()` helper. */
export function descNullsLast(column: AnyColumn | SQLWrapper): SQL {
  return sql`${column} desc nulls last`;
}

/** Comma-separated column list for PARTITION BY / DISTINCT tuples. */
export function sqlColumns(
  ...columns: (AnyColumn | SQLWrapper)[]
): SQL {
  return sql.join(
    columns.map((column) => sql`${column}`),
    sql`, `,
  );
}
