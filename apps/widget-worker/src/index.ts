import * as http from "node:http";
import { sql } from "drizzle-orm";
import {
  requeueStaleCalculations,
  stopCalculations,
  triggerWidgetCalculations,
} from "./calculations.js";
import { workerHealthPort } from "./config.js";
import { db, pool, startDbListener } from "./db.js";
import {
  bootstrapDefaultPlugins,
  initializeInstalledPlugins,
  triggerPluginJobs,
} from "./lifecycle.js";
import { shutdownAllPluginThreads } from "./thread-pool.js";

let workerReady = false;

const healthServer = http.createServer((req, res) => {
  if (req.url !== "/healthcheck") {
    res.writeHead(404).end();
    return;
  }
  void (async () => {
    if (!workerReady) {
      res.writeHead(503, { "Content-Type": "application/json" });
      res.end(JSON.stringify({ workerReady: false }));
      return;
    }
    try {
      await db.execute(sql`select 1`);
      res.writeHead(200, { "Content-Type": "application/json" });
      res.end(JSON.stringify({ workerReady: true, databaseAccessible: true }));
    } catch {
      res.writeHead(503, { "Content-Type": "application/json" });
      res.end(JSON.stringify({ workerReady: true, databaseAccessible: false }));
    }
  })();
});

healthServer.listen(workerHealthPort(), "127.0.0.1", () => {
  console.info(
    `[widget-worker] Healthcheck listening on 127.0.0.1:${workerHealthPort()}`,
  );
});

const onPluginStateChanged = () => {
  triggerWidgetCalculations();
};

try {
  await initializeInstalledPlugins();
  await bootstrapDefaultPlugins();
  await triggerPluginJobs(onPluginStateChanged);
  await requeueStaleCalculations();

  const listener = startDbListener({
    onPluginJobs: () => {
      void triggerPluginJobs(onPluginStateChanged);
    },
    onWidgetCalculations: () => {
      triggerWidgetCalculations();
    },
  });

  triggerWidgetCalculations();
  workerReady = true;
  console.info("[widget-worker] Ready.");

  const shutdown = async () => {
    workerReady = false;
    await listener.stop();
    await stopCalculations();
    await shutdownAllPluginThreads();
    await pool.end().catch(() => undefined);
    healthServer.close();
    process.exit(0);
  };

  process.once("SIGTERM", () => void shutdown());
  process.once("SIGINT", () => void shutdown());
} catch (error) {
  console.error("[widget-worker] Startup failed:", error);
  process.exit(1);
}
