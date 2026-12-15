import type { HealthCheckData } from "@total-report/core-contract/client/types";
import { db } from "../db/setup.js";
import { sql } from "drizzle-orm";
import type { RouteHandler } from "../utils/route-handler.js";

let apiStarted = false;

export const setApiStarted = (value: boolean) => {
  apiStarted = value;
};

export const healthCheckRoute: RouteHandler<HealthCheckData> = async () => {
  const dbAccessible = await checkDatabaseReady();
  return {
    status: apiStarted === false || dbAccessible === false ? 503 : 200,
    body: {
      apiStarted: apiStarted,
      databaseAccessible: dbAccessible,
    },
  };
};

async function checkDatabaseReady() {
  try {
    return await db
      .execute(sql`select 1`)
      .then(() => true)
      .catch(() => false);
  } catch {
    return false;
  }
}
