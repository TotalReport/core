import type {
  DashboardWidgetType,
  Plugin,
  PluginUninstallImpact,
} from "@total-report/core-contract/client";
import { CoreEntititesGenerator } from "@total-report/core-entities-generator/core-entities";
import { newUuidV7 } from "@total-report/core-entities-generator/utils";
import { expect } from "earl";
import { strToU8, zipSync } from "fflate";
import { randomBytes } from "node:crypto";
import { before, describe, test } from "mocha";
import { loginVerifiedTestUser } from "../../tools/auth.js";
import type { VerifiedTestUserSession } from "../../tools/auth.js";
import { publicClient } from "../../tools/client.js";

let client: VerifiedTestUserSession["client"];
let generator: CoreEntititesGenerator;
let userEmail: string;
let userId: string;

before(async () => {
  const session = await loginVerifiedTestUser();
  client = session.client;
  generator = session.generator;
  userEmail = session.email;
  const me = await client.me();
  userId = (me.body as { id: string }).id;
});

const BUSY_STATES = new Set(["installing", "upgrading", "uninstalling"]);

const EVENTS_MIGRATION = `
CREATE TABLE events (id serial PRIMARY KEY, name text NOT NULL);
CREATE INDEX events_name_idx ON events (name);
`;

/**
 * Declarative server module of a test plugin: a widget type whose data lists
 * the rows that the one-time hooks wrote into the plugin's own schema.
 */
const eventsServer = (widgetTypeId: string) => `
export default {
  widgetTypes: {
    [${JSON.stringify(widgetTypeId)}]: {
      title: "Plugin events",
      configSchema: { type: "object" },
      dataSchema: { type: "object" },
      async compute(ctx) {
        const rows = await ctx.database.query("SELECT name FROM events ORDER BY id");
        return { version: ctx.version, schema: ctx.database.schema, events: rows.map((row) => row.name) };
      },
    },
  },
  async onInstall(ctx) {
    await ctx.database.query("INSERT INTO events (name) VALUES ($1)", ["install " + ctx.version]);
  },
  async onUpgrade(ctx, info) {
    await ctx.database.query("INSERT INTO events (name) VALUES ($1)", [
      "upgrade " + info.fromVersion + " " + info.toVersion,
    ]);
  },
};
`;

const pluginZip = (options: {
  id: string;
  version: string;
  server: string;
  migrations?: Record<string, string>;
}): Uint8Array => {
  const files: Record<string, Uint8Array> = {
    "manifest.json": strToU8(
      JSON.stringify({
        id: options.id,
        name: `Test plugin ${options.id}`,
        version: options.version,
        apiVersion: 1,
      }),
    ),
    "server.js": strToU8(options.server),
  };
  for (const [name, sql] of Object.entries(options.migrations ?? {})) {
    files[`migrations/${name}`] = strToU8(sql);
  }
  return zipSync(files);
};

const uploadPlugin = (zip: Uint8Array) =>
  client.createPlugin({
    body: {
      file: new File([new Uint8Array(zip)], "plugin.zip", {
        type: "application/zip",
      }),
    },
  });

const randomPluginId = () => `tp-${randomBytes(4).toString("hex")}`;

const pluginSchema = (id: string) => `plugin_${id.replace(/-/g, "_")}`;

const waitUntilSettled = async (id: string): Promise<Plugin | undefined> => {
  const deadline = Date.now() + 15_000;
  for (;;) {
    const response = await client.readPlugin({ params: { id } });
    if (response.status === 404) {
      return undefined;
    }
    expect(response.status).toEqual(200);
    const plugin = response.body as Plugin;
    if (!BUSY_STATES.has(plugin.state)) {
      return plugin;
    }
    if (Date.now() > deadline) {
      throw new Error(`Plugin ${id} is still ${plugin.state}.`);
    }
    await new Promise((resolve) => setTimeout(resolve, 200));
  }
};

const widgetTypeIds = async (): Promise<string[]> => {
  const response = await client.findDashboardWidgetTypes();
  expect(response.status).toEqual(200);
  return (response.body as { items: DashboardWidgetType[] }).items.map(
    (item) => item.id,
  );
};

const computeWidget = async (
  typeId: string,
  config: Record<string, unknown> = {},
  timeoutMs?: number,
) => {
  const dashboard = await generator.dashboards.create({ variables: {} });
  const widget = await generator.dashboards.createWidget(dashboard.id, {
    typeId,
    config,
  });
  const settled = await generator.dashboards.waitUntilWidgetSettled({
    dashboardId: dashboard.id,
    widgetId: widget.id,
    timeoutMs,
  });
  return { dashboard, widget, settled };
};

describe("plugins", function () {
  this.timeout(30_000);

  test("installs the default plugins", async () => {
    const response = await client.findPlugins();
    expect(response.status).toEqual(200);
    const plugins = (response.body as { items: Plugin[] }).items;
    for (const id of [
      "text",
      "unique-test-status-counts",
      "status-dynamics",
      "status-transitions",
    ]) {
      const plugin = plugins.find((item) => item.id === id);
      expect(plugin?.source).toEqual("default");
      expect(plugin?.state).toEqual("installed");
      expect(plugin?.createdByUserId).toEqual(null);
      expect(plugin?.createdTimestamp).toBeTruthy();
      expect(plugin?.updatedByUserId).toEqual(null);
      expect(plugin?.widgetTypeIds).toEqual([id]);
      expect(plugin?.uiManifestUrl).toEqual(
        `/v1/plugins/${id}/${plugin!.version}/ui/mf-manifest.json`,
      );
    }

    const types = await client.findDashboardWidgetTypes();
    expect(types.status).toEqual(200);
    const text = (types.body as { items: DashboardWidgetType[] }).items.find(
      (item) => item.id === "text",
    );
    expect(text?.pluginId).toEqual("text");
  });

  test("serves the plugin UI manifest without authentication", async () => {
    const response = await client.readPlugin({ params: { id: "text" } });
    expect(response.status).toEqual(200);
    const plugin = response.body as Plugin;
    const ui = await fetch(
      `http://localhost:${process.env["CORE_SERVICE_PORT"]}${plugin.uiManifestUrl}`,
    );
    expect(ui.status).toEqual(200);
    const manifest = (await ui.json()) as { name: string };
    expect(manifest.name).toEqual("total_report_plugin_text");
  });

  test("installs an uploaded plugin, runs migrations and onInstall in its own schema", async () => {
    const id = randomPluginId();
    const widgetTypeId = `${id}-events`;
    const response = await uploadPlugin(
      pluginZip({
        id,
        version: "1.0.0",
        server: eventsServer(widgetTypeId),
        migrations: { "0001_events.sql": EVENTS_MIGRATION },
      }),
    );
    expect(response.status).toEqual(202);
    expect((response.body as Plugin).state).toEqual("installing");

    const plugin = await waitUntilSettled(id);
    expect(plugin?.state).toEqual("installed");
    expect(plugin?.source).toEqual("uploaded");
    expect(plugin?.widgetTypeIds).toEqual([widgetTypeId]);
    expect(plugin?.uiManifestUrl).toEqual(undefined);
    expect((await widgetTypeIds()).includes(widgetTypeId)).toEqual(true);

    const { settled } = await computeWidget(widgetTypeId);
    expect(settled.calculationStatus).toEqual("ready");
    expect(settled.data).toEqual({
      version: "1.0.0",
      schema: pluginSchema(id),
      events: ["install 1.0.0"],
    });
  });

  test("upgrades a plugin, runs new migrations and onUpgrade", async () => {
    const id = randomPluginId();
    const widgetTypeId = `${id}-events`;
    const migrations = { "0001_events.sql": EVENTS_MIGRATION };
    await uploadPlugin(
      pluginZip({
        id,
        version: "1.0.0",
        server: eventsServer(widgetTypeId),
        migrations,
      }),
    );
    expect((await waitUntilSettled(id))?.state).toEqual("installed");
    const { dashboard, widget } = await computeWidget(widgetTypeId);

    const sameVersion = await uploadPlugin(
      pluginZip({ id, version: "1.0.0", server: eventsServer(widgetTypeId) }),
    );
    expect(sameVersion.status).toEqual(409);

    const upgrade = await uploadPlugin(
      pluginZip({
        id,
        version: "1.1.0",
        server: eventsServer(widgetTypeId),
        migrations: {
          ...migrations,
          "0002_event_note.sql": "ALTER TABLE events ADD COLUMN note text;",
        },
      }),
    );
    expect(upgrade.status).toEqual(202);
    expect((upgrade.body as Plugin).state).toEqual("upgrading");
    const upgraded = await waitUntilSettled(id);
    expect(upgraded?.state).toEqual("installed");
    expect(upgraded?.version).toEqual("1.1.0");

    await client.recalculateDashboardWidget({
      params: { dashboardId: dashboard.id, widgetId: widget.id },
    });
    const settled = await generator.dashboards.waitUntilWidgetSettled({
      dashboardId: dashboard.id,
      widgetId: widget.id,
    });
    expect(settled.data).toEqual({
      version: "1.1.0",
      schema: pluginSchema(id),
      events: ["install 1.0.0", "upgrade 1.0.0 1.1.0"],
    });
  });

  test("a failing migration leaves the plugin failed; a fixed upload installs", async () => {
    const id = randomPluginId();
    const widgetTypeId = `${id}-events`;
    await uploadPlugin(
      pluginZip({
        id,
        version: "1.0.0",
        server: eventsServer(widgetTypeId),
        migrations: {
          "0001_events.sql": EVENTS_MIGRATION,
          "0002_broken.sql": "ALTER TABLE missing_table ADD COLUMN x int;",
        },
      }),
    );
    const failed = await waitUntilSettled(id);
    expect(failed?.state).toEqual("failed");
    expect(failed?.error).not.toEqual(undefined);
    expect(failed?.widgetTypeIds).toEqual([]);
    expect((await widgetTypeIds()).includes(widgetTypeId)).toEqual(false);

    await uploadPlugin(
      pluginZip({
        id,
        version: "1.0.1",
        server: eventsServer(widgetTypeId),
        migrations: { "0001_events.sql": EVENTS_MIGRATION },
      }),
    );
    const installed = await waitUntilSettled(id);
    expect(installed?.state).toEqual("installed");
    expect(installed?.error).toEqual(undefined);
    const { settled } = await computeWidget(widgetTypeId);
    expect(settled.data).toEqual({
      version: "1.0.1",
      schema: pluginSchema(id),
      events: ["install 1.0.1"],
    });
  });

  test("rejects a package without a manifest", async () => {
    const response = await uploadPlugin(
      zipSync({ "server.js": strToU8("export default {};") }),
    );
    expect(response.status).toEqual(400);
  });

  test("enforces Postgres role isolation on core, report, and other plugin schemas", async () => {
    const otherId = randomPluginId();
    const otherWidgetId = `${otherId}-events`;
    await uploadPlugin(
      pluginZip({
        id: otherId,
        version: "1.0.0",
        server: eventsServer(otherWidgetId),
        migrations: { "0001_events.sql": EVENTS_MIGRATION },
      }),
    );
    expect((await waitUntilSettled(otherId))?.state).toEqual("installed");

    const probeId = randomPluginId();
    const probeWidgetId = `${probeId}-probe`;
    const otherSchema = pluginSchema(otherId);
    const probeServer = `
export default {
  widgetTypes: {
    [${JSON.stringify(probeWidgetId)}]: {
      title: "SQL isolation probe",
      configSchema: { type: "object" },
      dataSchema: { type: "object" },
      async compute(ctx) {
        const checkBlocked = async (sql) => {
          try {
            await ctx.database.query(sql);
            return "ALLOWED";
          } catch (err) {
            return "BLOCKED";
          }
        };

        await ctx.database.query("INSERT INTO scratch (note) VALUES ('own-write')");
        const ownRows = await ctx.database.query("SELECT note FROM scratch");
        const reportUsers = await ctx.database.query(
          "SELECT id, email, is_active FROM report.users WHERE email = $1",
          [ctx.config.email],
        );

        return {
          ownNotes: ownRows.map((r) => r.note),
          reportUser: reportUsers[0] ?? null,
          userPasswordColumn: await checkBlocked("SELECT password_hash FROM report.users"),
          coreUsers: await checkBlocked("SELECT * FROM core.users"),
          coreSessions: await checkBlocked("SELECT * FROM core.sessions"),
          coreArchives: await checkBlocked("SELECT * FROM core.plugin_archives"),
          writeReportLaunches: await checkBlocked(
            "INSERT INTO report.launches (id, name, created_timestamp, started_timestamp) VALUES ('00000000-0000-0000-0000-000000000000', 'x', now(), now())"
          ),
          readOtherPlugin: await checkBlocked("SELECT * FROM " + ${JSON.stringify(otherSchema)} + ".events"),
          writeOtherPlugin: await checkBlocked("INSERT INTO " + ${JSON.stringify(otherSchema)} + ".events (name) VALUES ('hack')"),
        };
      },
    },
  },
};
`;

    await uploadPlugin(
      pluginZip({
        id: probeId,
        version: "1.0.0",
        server: probeServer,
        migrations: {
          "0001_scratch.sql": "CREATE TABLE scratch (note text NOT NULL);",
        },
      }),
    );
    expect((await waitUntilSettled(probeId))?.state).toEqual("installed");

    const { settled } = await computeWidget(probeWidgetId, {
      email: userEmail,
    });
    expect(settled.calculationStatus).toEqual("ready");
    expect(settled.data).toEqual({
      ownNotes: ["own-write"],
      reportUser: {
        id: String(userId),
        email: userEmail,
        is_active: true,
      },
      userPasswordColumn: "BLOCKED",
      coreUsers: "BLOCKED",
      coreSessions: "BLOCKED",
      coreArchives: "BLOCKED",
      writeReportLaunches: "BLOCKED",
      readOtherPlugin: "BLOCKED",
      writeOtherPlugin: "BLOCKED",
    });
  });

  test("heavy widget calculation does not block core-service, and timed-out thread respawns", async () => {
    const id = randomPluginId();
    const widgetTypeId = `${id}-cpu`;
    const cpuServer = `
export default {
  widgetTypes: {
    [${JSON.stringify(widgetTypeId)}]: {
      title: "CPU probe",
      configSchema: { type: "object" },
      dataSchema: { type: "object" },
      async compute({ config }) {
        if (config.hang === true) {
          for (;;) {}
        }
        const spinMs = typeof config.spinMs === "number" ? config.spinMs : 0;
        const end = Date.now() + spinMs;
        while (Date.now() < end) {}
        return { ok: true, spinMs };
      },
    },
  },
};
`;
    await uploadPlugin(pluginZip({ id, version: "1.0.0", server: cpuServer }));
    expect((await waitUntilSettled(id))?.state).toEqual("installed");

    // 1. Non-blocking: start a 1500ms synchronous spin in widget-worker and
    // verify core-service handles requests immediately in parallel.
    const dashboard = await generator.dashboards.create({ variables: {} });
    const spinWidget = await generator.dashboards.createWidget(dashboard.id, {
      typeId: widgetTypeId,
      config: { spinMs: 1500 },
    });

    const t0 = Date.now();
    const [hc, launches] = await Promise.all([
      publicClient.healthCheck(),
      client.findLaunches({ query: { limit: 5, offset: 0 } }),
    ]);
    const apiLatencyMs = Date.now() - t0;
    expect(hc.status).toEqual(200);
    expect(launches.status).toEqual(200);
    expect(apiLatencyMs).toBeLessThan(1000);

    const spinSettled = await generator.dashboards.waitUntilWidgetSettled({
      dashboardId: dashboard.id,
      widgetId: spinWidget.id,
    });
    expect(spinSettled.calculationStatus).toEqual("ready");
    expect(spinSettled.data).toEqual({ ok: true, spinMs: 1500 });

    // 2. Timeout & respawn: infinite loop exceeds WIDGET_CALCULATION_TIMEOUT_MS (4s in test env).
    const hung = await computeWidget(widgetTypeId, { hang: true }, 15_000);
    expect(hung.settled.calculationStatus).toEqual("failed");
    expect(hung.settled.calculationError?.includes("timed out")).toEqual(true);

    // Next calculation on the same plugin succeeds in a freshly spawned worker thread.
    const recovered = await computeWidget(widgetTypeId, { spinMs: 10 });
    expect(recovered.settled.calculationStatus).toEqual("ready");
    expect(recovered.settled.data).toEqual({ ok: true, spinMs: 10 });
  });

  test("shows the uninstall impact, then deletes widgets and the plugin", async () => {
    const id = randomPluginId();
    const widgetTypeId = `${id}-events`;
    await uploadPlugin(
      pluginZip({
        id,
        version: "1.0.0",
        server: eventsServer(widgetTypeId),
        migrations: { "0001_events.sql": EVENTS_MIGRATION },
      }),
    );
    expect((await waitUntilSettled(id))?.state).toEqual("installed");
    const { dashboard, widget } = await computeWidget(widgetTypeId);

    const impact = await client.readPluginUninstallImpact({ params: { id } });
    expect(impact.status).toEqual(200);
    expect(impact.body as PluginUninstallImpact).toEqual({
      widgetTypes: [{ id: widgetTypeId, title: "Plugin events" }],
      dashboards: [
        { id: dashboard.id, title: dashboard.title, widgetCount: 1 },
      ],
      widgetCount: 1,
    });

    const uninstall = await client.uninstallPlugin({ params: { id } });
    expect(uninstall.status).toEqual(202);
    expect(await waitUntilSettled(id)).toEqual(undefined);

    const removed = await client.readDashboardWidget({
      params: { dashboardId: dashboard.id, widgetId: widget.id },
    });
    expect(removed.status).toEqual(404);
    expect((await widgetTypeIds()).includes(widgetTypeId)).toEqual(false);
  });

  test("records the uploader and the user requesting later plugin changes", async () => {
    const id = randomPluginId();
    const widgetTypeId = `${id}-audit`;
    const zip = (version: string) =>
      pluginZip({
        id,
        version,
        server: eventsServer(widgetTypeId),
        migrations: { "0001_events.sql": EVENTS_MIGRATION },
      });
    await uploadPlugin(zip("1.0.0"));
    const installed = await waitUntilSettled(id);
    expect(installed?.state).toEqual("installed");
    expect(installed?.createdByUserId).toEqual(Number(userId));
    expect(installed?.createdTimestamp).toBeTruthy();
    expect(installed?.updatedByUserId).toEqual(Number(userId));

    const { dashboard } = await computeWidget(widgetTypeId);
    const editor = await loginVerifiedTestUser();
    const upgrade = await editor.client.createPlugin({
      body: {
        file: new File([new Uint8Array(zip("1.0.1"))], "plugin.zip", {
          type: "application/zip",
        }),
      },
    });
    expect(upgrade.status).toEqual(202);
    const upgraded = await waitUntilSettled(id);
    expect(upgraded?.state).toEqual("installed");
    expect(upgraded?.createdByUserId).toEqual(Number(userId));
    expect(upgraded?.createdTimestamp).toEqual(installed?.createdTimestamp);
    expect(upgraded?.updatedByUserId).toEqual(editor.userId);

    const pluginUser = await findPluginUser(id);
    const lookup = await client.readUser({
      params: { id: Number(pluginUser!.id) },
    });
    expect(lookup.status).toEqual(200);

    const uninstall = await editor.client.uninstallPlugin({ params: { id } });
    expect(uninstall.status).toEqual(202);
    expect(await waitUntilSettled(id)).toEqual(undefined);
    const changed = await generator.dashboards.read(dashboard.id);
    expect(changed.createdByUserId).toEqual(Number(userId));
    expect(changed.updatedByUserId).toEqual(editor.userId);
    expect(changed.widgets.length).toEqual(0);
  });

  test("an uninstalled default plugin stays listed and can be reinstalled", async () => {
    const pluginUser = await findPluginUser("text");
    const uninstall = await client.uninstallPlugin({ params: { id: "text" } });
    expect(uninstall.status).toEqual(202);
    const uninstalled = await waitUntilSettled("text");
    expect(uninstalled?.state).toEqual("uninstalled");
    expect((await widgetTypeIds()).includes("text")).toEqual(false);
    const deactivated = await findPluginUser("text");
    expect(deactivated?.id).toEqual(pluginUser!.id);
    expect(deactivated?.isActive).toEqual(false);

    const dashboard = await generator.dashboards.create({ variables: {} });
    const create = await client.createDashboardWidget({
      params: { dashboardId: dashboard.id },
      body: { id: newUuidV7(), typeId: "text", config: { content: "x" } },
    });
    expect(create.status).toEqual(400);

    const install = await client.installPlugin({ params: { id: "text" } });
    expect(install.status).toEqual(202);
    const reinstalled = await waitUntilSettled("text");
    expect(reinstalled?.state).toEqual("installed");
    expect(reinstalled?.source).toEqual("default");
    expect((await widgetTypeIds()).includes("text")).toEqual(true);
    const reactivated = await findPluginUser("text");
    expect(reactivated?.id).toEqual(pluginUser!.id);
    expect(reactivated?.isActive).toEqual(true);
  });

  test("creates a plugin user and lets compute call the API as that user", async () => {
    const pluginUser = await findPluginUser("text");
    expect(pluginUser?.type).toEqual("plugin");
    expect(pluginUser?.pluginId).toEqual("text");
    expect(pluginUser?.isActive).toEqual(true);
    expect(pluginUser?.email).toEqual(null);

    const id = randomPluginId();
    const widgetTypeId = `${id}-api`;
    const apiServer = `
export default {
  widgetTypes: {
    [${JSON.stringify(widgetTypeId)}]: {
      title: "API probe",
      configSchema: { type: "object" },
      dataSchema: { type: "object" },
      async compute(ctx) {
        const me = await ctx.api.request("/v1/auth/me");
        const launches = await ctx.api.request("/v1/launches?limit=1&offset=0");
        const created = await ctx.api.request("/v1/launches", {
          method: "POST",
          body: { id: "00000000-0000-7000-8000-000000000001", name: "plugin-write" },
        });
        return {
          meStatus: me.status,
          meType: me.body && me.body.type,
          pluginId: me.body && me.body.pluginId,
          launchesStatus: launches.status,
          createStatus: created.status,
        };
      },
    },
  },
};
`;
    await uploadPlugin(pluginZip({ id, version: "1.0.0", server: apiServer }));
    expect((await waitUntilSettled(id))?.state).toEqual("installed");

    const uploadedUser = await findPluginUser(id);
    expect(uploadedUser?.type).toEqual("plugin");
    expect(uploadedUser?.isActive).toEqual(true);

    const { settled } = await computeWidget(widgetTypeId);
    expect(settled.calculationStatus).toEqual("ready");
    expect(settled.data).toEqual({
      meStatus: 200,
      meType: "plugin",
      pluginId: id,
      launchesStatus: 200,
      createStatus: 403,
    });
  });

  test("deactivates the plugin user on uninstall and reactivates the same id on reinstall", async () => {
    const id = randomPluginId();
    const widgetTypeId = `${id}-events`;
    await uploadPlugin(
      pluginZip({
        id,
        version: "1.0.0",
        server: eventsServer(widgetTypeId),
        migrations: { "0001_events.sql": EVENTS_MIGRATION },
      }),
    );
    expect((await waitUntilSettled(id))?.state).toEqual("installed");
    const created = await findPluginUser(id);
    expect(created?.id).toBeA(Number);

    const uninstall = await client.uninstallPlugin({ params: { id } });
    expect(uninstall.status).toEqual(202);
    expect(await waitUntilSettled(id)).toEqual(undefined);

    const deactivated = await findPluginUser(id);
    expect(deactivated?.id).toEqual(created!.id);
    expect(deactivated?.isActive).toEqual(false);
    expect(deactivated?.type).toEqual("plugin");

    await uploadPlugin(
      pluginZip({
        id,
        version: "1.0.0",
        server: eventsServer(widgetTypeId),
        migrations: { "0001_events.sql": EVENTS_MIGRATION },
      }),
    );
    expect((await waitUntilSettled(id))?.state).toEqual("installed");
    const reactivated = await findPluginUser(id);
    expect(reactivated?.id).toEqual(created!.id);
    expect(reactivated?.isActive).toEqual(true);
  });
});

const findPluginUser = async (pluginId: string) =>
  generator.users.findByPluginId(pluginId);
