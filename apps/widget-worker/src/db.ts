import { drizzle } from "drizzle-orm/node-postgres";
import pg from "pg";
import { widgetWorkerDbUrl } from "./config.js";

const { Pool, Client } = pg;

export const pool = new Pool({
  connectionString: widgetWorkerDbUrl(),
  options: "-c search_path=core,report,public",
});

export const db = drizzle(pool);

export type DbNotificationHandlers = {
  onPluginJobs: () => void;
  onWidgetCalculations: () => void;
};

/**
 * Dedicated connection for `LISTEN plugin_jobs` and `LISTEN widget_calculations`,
 * with automatic reconnect and periodic fallback wakeups.
 */
export const startDbListener = (
  handlers: DbNotificationHandlers,
): { stop: () => Promise<void> } => {
  let stopped = false;
  let currentClient: pg.Client | undefined;
  let reconnectTimer: ReturnType<typeof setTimeout> | undefined;

  const fallbackInterval = setInterval(() => {
    handlers.onPluginJobs();
    handlers.onWidgetCalculations();
  }, 5_000);
  fallbackInterval.unref();

  const connect = async () => {
    if (stopped) {
      return;
    }
    const client = new Client({ connectionString: widgetWorkerDbUrl() });
    currentClient = client;

    client.on("notification", (msg) => {
      if (msg.channel === "plugin_jobs") {
        handlers.onPluginJobs();
      } else if (msg.channel === "widget_calculations") {
        handlers.onWidgetCalculations();
      }
    });

    client.on("error", (error) => {
      if (!stopped) {
        console.error("[widget-worker] LISTEN client error:", error.message);
      }
      void client.end().catch(() => undefined);
      if (currentClient === client) {
        currentClient = undefined;
      }
      scheduleReconnect();
    });

    client.on("end", () => {
      if (currentClient === client) {
        currentClient = undefined;
      }
      if (!stopped) {
        scheduleReconnect();
      }
    });

    try {
      await client.connect();
      await client.query("LISTEN plugin_jobs; LISTEN widget_calculations;");
      // Trigger a sweep immediately after (re)subscribing so nothing missed during reconnect waits for fallback.
      handlers.onPluginJobs();
      handlers.onWidgetCalculations();
    } catch (error) {
      if (!stopped) {
        console.error(
          "[widget-worker] Failed to connect LISTEN client:",
          error instanceof Error ? error.message : error,
        );
      }
      await client.end().catch(() => undefined);
      if (currentClient === client) {
        currentClient = undefined;
      }
      scheduleReconnect();
    }
  };

  const scheduleReconnect = () => {
    if (stopped || reconnectTimer !== undefined) {
      return;
    }
    reconnectTimer = setTimeout(() => {
      reconnectTimer = undefined;
      void connect();
    }, 1_000);
    reconnectTimer.unref();
  };

  void connect();

  return {
    stop: async () => {
      stopped = true;
      clearInterval(fallbackInterval);
      if (reconnectTimer !== undefined) {
        clearTimeout(reconnectTimer);
      }
      const client = currentClient;
      currentClient = undefined;
      if (client !== undefined) {
        await client.end().catch(() => undefined);
      }
    },
  };
};
