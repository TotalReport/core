import {
  dashboards,
  dashboardWidgets,
  dashboardWidgetTypes,
  plugins,
} from "@total-report/core-schema/schema";
import type { JsonObject } from "@total-report/widget-plugin-api";
import { and, asc, eq, inArray, isNull, or } from "drizzle-orm";
import { alias } from "drizzle-orm/pg-core";
import { calculationTimeoutMs, workerConcurrency } from "./config.js";
import { db } from "./db.js";
import { runWidgetComputeInThread } from "./thread-pool.js";
import {
  DashboardVarResolveError,
  resolveDashboardConfig,
} from "./utils/dashboard-var-resolver.js";

type ClaimedWidget = {
  widgetId: string;
  typeId: string;
  pluginId: string | null;
  pluginState: (typeof plugins.$inferSelect)["state"] | null;
  config: Record<string, unknown>;
  variables: Record<string, unknown>;
};

let inFlight = 0;
let pumping = false;
let pumpAgain = false;
let stopped = false;

/**
 * Resets widgets left in `running` from a crashed/restarted worker back to `pending`.
 */
export const requeueStaleCalculations = async (): Promise<void> => {
  await db
    .update(dashboardWidgets)
    .set({ calculationStatus: "pending", calculationStartedTimestamp: null })
    .where(
      and(
        eq(dashboardWidgets.calculationStatus, "running"),
        eq(dashboardWidgets.disabled, false),
      ),
    );
};

/**
 * Locks the oldest pending widget (skipping ones other workers hold) and marks
 * it running. Widgets whose plugin is mid-job wait until the job settles.
 */
const claimNextWidget = async (): Promise<ClaimedWidget | undefined> =>
  await db.transaction(async (tx) => {
    // Postgres rejects schema-qualified names in `FOR UPDATE OF`.
    const widget = alias(dashboardWidgets, "widget");
    const [job] = await tx
      .select({
        widgetId: widget.id,
        typeId: widget.typeId,
        pluginId: dashboardWidgetTypes.pluginId,
        pluginState: plugins.state,
        config: widget.config,
        variables: dashboards.variables,
      })
      .from(widget)
      .innerJoin(dashboards, eq(dashboards.id, widget.dashboardId))
      .innerJoin(
        dashboardWidgetTypes,
        eq(dashboardWidgetTypes.id, widget.typeId),
      )
      .leftJoin(plugins, eq(plugins.id, dashboardWidgetTypes.pluginId))
      .where(
        and(
          eq(widget.calculationStatus, "pending"),
          eq(widget.disabled, false),
          or(
            isNull(plugins.id),
            inArray(plugins.state, ["installed", "failed", "uninstalled"]),
          ),
        ),
      )
      .orderBy(
        asc(widget.calculationRequestedTimestamp),
        asc(widget.createdTimestamp),
      )
      .limit(1)
      .for("update", { of: widget, skipLocked: true });
    if (job === undefined) {
      return undefined;
    }
    await tx
      .update(dashboardWidgets)
      .set({
        calculationStatus: "running",
        calculationStartedTimestamp: new Date(),
        calculationError: null,
      })
      .where(eq(dashboardWidgets.id, job.widgetId));
    return job;
  });

/** Writes the outcome only if no newer recalculation reset the widget meanwhile. */
const finishCalculation = (
  widgetId: string,
  outcome: Partial<typeof dashboardWidgets.$inferInsert>,
) =>
  db
    .update(dashboardWidgets)
    .set({ ...outcome, calculatedTimestamp: new Date() })
    .where(
      and(
        eq(dashboardWidgets.id, widgetId),
        eq(dashboardWidgets.calculationStatus, "running"),
      ),
    );

const executeClaimedWidget = async (job: ClaimedWidget): Promise<void> => {
  try {
    if (job.pluginState !== "installed" || job.pluginId === null) {
      throw new Error(
        `Widget type "${job.typeId}" plugin is not installed (state: ${job.pluginState ?? "missing"}).`,
      );
    }

    const resolved = resolveDashboardConfig(job.config, job.variables ?? {});
    if (
      resolved === null ||
      typeof resolved !== "object" ||
      Array.isArray(resolved)
    ) {
      throw new Error("Resolved widget config must be a JSON object.");
    }

    const data = await runWidgetComputeInThread(
      job.pluginId,
      job.typeId,
      resolved as JsonObject,
      calculationTimeoutMs(),
    );

    await finishCalculation(job.widgetId, {
      calculationStatus: "ready",
      data: data as Record<string, unknown> | unknown[],
      calculationError: null,
    });
  } catch (error) {
    const message =
      error instanceof DashboardVarResolveError || error instanceof Error
        ? error.message
        : "Widget calculation failed.";
    await finishCalculation(job.widgetId, {
      calculationStatus: "failed",
      calculationError: message,
    }).catch((dbErr) => {
      console.error(
        `[widget-worker] Failed to persist widget error for ${job.widgetId}:`,
        dbErr,
      );
    });
  }
};

export const triggerWidgetCalculations = (): void => {
  if (stopped) {
    return;
  }
  pumpAgain = true;
  if (!pumping) {
    void pump();
  }
};

const pump = async (): Promise<void> => {
  if (pumping) {
    return;
  }
  pumping = true;
  try {
    while (pumpAgain && !stopped) {
      pumpAgain = false;
      const limit = workerConcurrency();
      while (inFlight < limit && !stopped) {
        const job = await claimNextWidget();
        if (job === undefined) {
          break;
        }
        inFlight += 1;
        void executeClaimedWidget(job).finally(() => {
          inFlight -= 1;
          triggerWidgetCalculations();
        });
      }
    }
  } catch (error) {
    console.error("[widget-worker] Error claiming widget calculations:", error);
  } finally {
    pumping = false;
    if (pumpAgain && !stopped && inFlight < workerConcurrency()) {
      void pump();
    }
  }
};

export const stopCalculations = async (): Promise<void> => {
  stopped = true;
  const deadline = Date.now() + 5_000;
  while (inFlight > 0 && Date.now() < deadline) {
    await new Promise((resolve) => setTimeout(resolve, 50));
  }
};
