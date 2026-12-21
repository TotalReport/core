import { drizzle } from "drizzle-orm/node-postgres";
import pg from "pg";

const { Pool } = pg;

export const pool = new Pool({
  connectionString: process.env["DB_URL"],
  options: "-c search_path=core,public",
});

export const db = drizzle(pool);
