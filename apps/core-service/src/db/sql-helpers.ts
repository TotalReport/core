import { type AnyColumn, type SQL, type SQLWrapper, sql } from "drizzle-orm";

/** Match ids using one parameter, regardless of the number of ids. */
export function idsCondition(
  column: AnyColumn,
  ids: string[],
  kind: "uuid" | "text",
): SQL {
  if (ids.length === 0) {
    return sql`false`;
  }
  const values = sql`jsonb_array_elements_text(${JSON.stringify(ids)}::jsonb)`;
  return kind === "uuid"
    ? sql`${column} IN (SELECT value::uuid FROM ${values})`
    : sql`${column} IN (SELECT value FROM ${values})`;
}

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
