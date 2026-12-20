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

let client: VerifiedTestUserSession["client"];
let generator: CoreEntititesGenerator;

before(async () => {
  ({ client, generator } = await loginVerifiedTestUser());
});

const BUSY_STATES = new Set(["installing", "upgrading", "uninstalling"]);

const EVENTS_MIGRATION =
  "CREATE TABLE events (id serial PRIMARY KEY, name text NOT NULL);";

/**
 * Server code of a test plugin: a widget type whose data lists the rows
 * that the one-time hooks wrote into the plugin's own table.
 */
const eventsServer = (widgetTypeId: string) => `
export default {
  onload(ctx) {
    ctx.registerWidgetType({
      id: ${JSON.stringify(widgetTypeId)},
      title: "Plugin events",
      configSchema: { type: "object" },
      dataSchema: { type: "object" },
      async compute() {
        const rows = await ctx.database.query("SELECT name FROM events ORDER BY id");
        return { version: ctx.version, events: rows.map((row) => row.name) };
      },
    });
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

const computeWidget = async (typeId: string) => {
  const dashboard = await generator.dashboards.create({ variables: {} });
  const widget = await generator.dashboards.createWidget(dashboard.id, {
    typeId,
    config: {},
  });
  const settled = await generator.dashboards.waitUntilWidgetSettled({
    dashboardId: dashboard.id,
    widgetId: widget.id,
  });
  return { dashboard, widget, settled };
};

describe("plugins", function () {
  this.timeout(30_000);

  test("installs the default plugins", async () => {
    const response = await client.findPlugins();
    expect(response.status).toEqual(200);
    const plugins = (response.body as { items: Plugin[] }).items;
    for (const id of ["text", "unique-test-status-counts"]) {
      const plugin = plugins.find((item) => item.id === id);
      expect(plugin?.source).toEqual("default");
      expect(plugin?.state).toEqual("installed");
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

  test("installs an uploaded plugin, runs migrations and onInstall", async () => {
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
      events: ["install 1.0.1"],
    });
  });

  test("rejects a package without a manifest", async () => {
    const response = await uploadPlugin(
      zipSync({ "server.js": strToU8("export default {};") }),
    );
    expect(response.status).toEqual(400);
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

  test("an uninstalled default plugin stays listed and can be reinstalled", async () => {
    const uninstall = await client.uninstallPlugin({ params: { id: "text" } });
    expect(uninstall.status).toEqual(202);
    const uninstalled = await waitUntilSettled("text");
    expect(uninstalled?.state).toEqual("uninstalled");
    expect((await widgetTypeIds()).includes("text")).toEqual(false);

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
  });
});
