import { plugins } from "@total-report/core-schema/schema";
import { eq, sql } from "drizzle-orm";
import { db } from "./db.js";

const readFunctionUserId = (raw: unknown, pluginId: string): number => {
  const userId = typeof raw === "number" ? raw : Number(raw);
  if (!Number.isFinite(userId)) {
    throw new Error(`Failed to ensure plugin user for "${pluginId}".`);
  }
  return userId;
};

/** Creates or reactivates the plugin user. Lifecycle only. */
export const ensurePluginUser = async (pluginId: string): Promise<number> => {
  const result = await db.execute<{ ensure_plugin_user: string | number }>(
    sql`SELECT core.ensure_plugin_user(${pluginId}) AS ensure_plugin_user`,
  );
  return readFunctionUserId(result.rows[0]?.ensure_plugin_user, pluginId);
};

export const deactivatePluginUser = async (pluginId: string): Promise<void> => {
  await db.execute(sql`SELECT core.deactivate_plugin_user(${pluginId})`);
};

/**
 * Reads the live plugin user id from `plugins.user_id`.
 * Does not create or reactivate the user.
 */
export const readPluginUserId = async (pluginId: string): Promise<number> => {
  const rows = await db
    .select({ userId: plugins.userId })
    .from(plugins)
    .where(eq(plugins.id, pluginId))
    .limit(1);
  const userId = rows[0]?.userId;
  if (userId == null) {
    throw new Error(`Plugin "${pluginId}" has no API user.`);
  }
  return userId;
};
