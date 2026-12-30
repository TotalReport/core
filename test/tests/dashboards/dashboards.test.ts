import { CoreEntititesGenerator } from "@total-report/core-entities-generator/core-entities";
import { newUuidV7 } from "@total-report/core-entities-generator/utils";
import { DEFAULT_TEST_STATUSES } from "@total-report/core-schema/constants";
import { expect } from "earl";
import { before, beforeEach, describe, test } from "mocha";
import { loginVerifiedTestUser } from "../../tools/auth.js";
import type { VerifiedTestUserSession } from "../../tools/auth.js";

let client: VerifiedTestUserSession["client"];
let generator: CoreEntititesGenerator;

before(async () => {
  ({ client, generator } = await loginVerifiedTestUser());
});

describe("dashboards", () => {
  beforeEach(async () => {
    await generator.dashboards.deleteAll();
    await generator.launches.deleteAll();
  });

  test("lists built-in widget types", async () => {
    const types = await client.findDashboardWidgetTypes();
    expect(types.status).toEqual(200);
    if (types.status !== 200) {
      return;
    }
    const ids = types.body.items.map((item) => item.id);
    expect(ids.includes("text")).toEqual(true);
    expect(ids.includes("unique-test-status-counts")).toEqual(true);
    expect(ids.includes("status-dynamics")).toEqual(true);
    expect(ids.includes("status-transitions")).toEqual(true);
  });

  test("rejects a dashboard ID that is not UUIDv7", async () => {
    const response = await client.createDashboard({
      body: {
        id: "550e8400-e29b-41d4-a716-446655440000",
        title: "Release health",
        variables: {},
      },
    });
    expect(response.status).toEqual(400);
  });

  test("rejects a widget ID that is not UUIDv7", async () => {
    const dashboard = await generator.dashboards.create({ variables: {} });
    const response = await client.createDashboardWidget({
      params: { dashboardId: dashboard.id },
      body: {
        id: "550e8400-e29b-41d4-a716-446655440000",
        typeId: "text",
        title: "Note",
        config: { content: "Hello" },
      },
    });
    expect(response.status).toEqual(400);
  });

  test("creates, lists, patches, and deletes a dashboard", async () => {
    const id = newUuidV7();
    const created = await client.createDashboard({
      body: {
        id,
        title: "Release health",
        variables: { launchIds: [] },
      },
    });
    expect(created.status).toEqual(201);
    if (created.status !== 201) {
      return;
    }
    expect(created.body.id).toEqual(id);
    expect(created.body.title).toEqual("Release health");
    expect(created.body.variables).toEqual({ launchIds: [] });

    const listed = await client.findDashboards({
      query: { "title~cnt": "Release", limit: 10, offset: 0 },
    });
    expect(listed.status).toEqual(200);
    if (listed.status !== 200) {
      return;
    }
    expect(listed.body.items.some((item) => item.id === id)).toEqual(true);

    const patched = await client.patchDashboard({
      params: { id },
      body: { title: "Release health v2" },
    });
    expect(patched.status).toEqual(200);
    if (patched.status !== 200) {
      return;
    }
    expect(patched.body.title).toEqual("Release health v2");

    const deleted = await client.deleteDashboard({ params: { id } });
    expect(deleted.status).toEqual(204);

    const missing = await client.readDashboard({ params: { id } });
    expect(missing.status).toEqual(404);
  });

  test("accepts bare string attributes as tag filters", async () => {
    const dashboard = await generator.dashboards.create({ variables: {} });
    const response = await client.createDashboardWidget({
      params: { dashboardId: dashboard.id },
      body: {
        id: newUuidV7(),
        typeId: "unique-test-status-counts",
        title: "Tag filter",
        config: {
          entityTypes: ["test"],
          attributes: ["release"],
          uniqueness: "params",
        },
      },
    });
    expect(response.status).toEqual(201);
    if (response.status !== 201) {
      return;
    }
    expect(response.body.config).toEqual({
      entityTypes: ["test"],
      attributes: ["release"],
      uniqueness: "params",
    });
  });

  test("rejects widget config that fails the type config schema", async () => {
    const dashboard = await generator.dashboards.create({ variables: {} });
    const response = await client.createDashboardWidget({
      params: { dashboardId: dashboard.id },
      body: {
        id: newUuidV7(),
        typeId: "unique-test-status-counts",
        title: "Bad attributes",
        config: {
          entityTypes: ["test"],
          attributes: [42],
          uniqueness: "params",
        },
      },
    });
    expect(response.status).toEqual(400);
    if (response.status !== 400) {
      return;
    }
    const message = String((response.body as { message?: string }).message);
    expect(
      message.includes("Widget config does not match type schema"),
    ).toEqual(true);
  });

  test("create auto-recalcs; reading and layout updates do not", async () => {
    const dashboard = await generator.dashboards.create({
      title: "Layout board",
      variables: {},
    });
    const textWidget = await generator.dashboards.createWidget(dashboard.id, {
      typeId: "text",
      title: "Notes",
      config: { content: "hello" },
      layoutW: 4,
      layoutH: 2,
    });

    expect(textWidget.priority).toEqual(1000);
    const settled = await generator.dashboards.waitUntilWidgetSettled({
      dashboardId: dashboard.id,
      widgetId: textWidget.id,
    });
    expect(settled.calculationStatus).toEqual("ready");
    expect(settled.data).toEqual({ content: "hello" });
    const calculatedAt = settled.calculatedTimestamp;

    const beforeRead = await client.readDashboard({
      params: { id: dashboard.id },
    });
    expect(beforeRead.status).toEqual(200);
    if (beforeRead.status !== 200) {
      return;
    }
    expect(beforeRead.body.widgets[0]!.calculatedTimestamp).toEqual(
      calculatedAt,
    );

    const afterRead = await client.readDashboard({
      params: { id: dashboard.id },
    });
    expect(afterRead.status).toEqual(200);
    if (afterRead.status !== 200) {
      return;
    }
    expect(afterRead.body.widgets[0]!.calculatedTimestamp).toEqual(
      calculatedAt,
    );
    expect(afterRead.body.widgets[0]!.calculationStatus).toEqual("ready");

    const layout = await client.updateDashboardLayout({
      params: { id: dashboard.id },
      body: {
        items: [
          {
            widgetId: textWidget.id,
            layoutW: 6,
            layoutH: 4,
          },
        ],
      },
    });
    expect(layout.status).toEqual(200);
    if (layout.status !== 200) {
      return;
    }
    expect(layout.body.widgets[0]!.priority).toEqual(1000);
    expect(layout.body.widgets[0]!.layoutW).toEqual(6);
    expect(layout.body.widgets[0]!.layoutH).toEqual(4);
    expect(layout.body.widgets[0]!.calculatedTimestamp).toEqual(calculatedAt);
  });

  test("patching variables or widget config auto-recalcs; rename does not", async () => {
    const dashboard = await generator.dashboards.create({
      title: "Params board",
      variables: { releaseName: "R1" },
    });
    const widget = await generator.dashboards.createWidget(dashboard.id, {
      typeId: "text",
      title: "Notes",
      config: { content: "Release ${releaseName}" },
    });
    const initial = await generator.dashboards.waitUntilWidgetSettled({
      dashboardId: dashboard.id,
      widgetId: widget.id,
    });
    expect(initial.data).toEqual({ content: "Release R1" });
    const initialCalculatedAt = initial.calculatedTimestamp;

    const renamedDashboard = await client.patchDashboard({
      params: { id: dashboard.id },
      body: { title: "Params board renamed" },
    });
    expect(renamedDashboard.status).toEqual(200);
    const afterRename = await client.readDashboardWidget({
      params: { dashboardId: dashboard.id, widgetId: widget.id },
    });
    expect(afterRename.status).toEqual(200);
    if (afterRename.status !== 200) {
      return;
    }
    expect(afterRename.body.calculatedTimestamp).toEqual(initialCalculatedAt);
    expect(afterRename.body.data).toEqual({ content: "Release R1" });

    const paramsPatched = await client.patchDashboard({
      params: { id: dashboard.id },
      body: { variables: { releaseName: "R2" } },
    });
    expect(paramsPatched.status).toEqual(200);
    const afterParams = await generator.dashboards.waitUntilWidgetSettled({
      dashboardId: dashboard.id,
      widgetId: widget.id,
    });
    expect(afterParams.data).toEqual({ content: "Release R2" });
    expect(afterParams.calculatedTimestamp).not.toEqual(initialCalculatedAt);

    const renamedWidget = await client.patchDashboardWidget({
      params: { dashboardId: dashboard.id, widgetId: widget.id },
      body: { title: "Notes renamed" },
    });
    expect(renamedWidget.status).toEqual(200);
    if (renamedWidget.status !== 200) {
      return;
    }
    expect(renamedWidget.body.title).toEqual("Notes renamed");
    expect(renamedWidget.body.calculatedTimestamp).toEqual(
      afterParams.calculatedTimestamp,
    );
    expect(renamedWidget.body.data).toEqual({ content: "Release R2" });

    const configPatched = await client.patchDashboardWidget({
      params: { dashboardId: dashboard.id, widgetId: widget.id },
      body: { config: { content: "Hello ${releaseName}" } },
    });
    expect(configPatched.status).toEqual(200);
    const afterConfig = await generator.dashboards.waitUntilWidgetSettled({
      dashboardId: dashboard.id,
      widgetId: widget.id,
    });
    expect(afterConfig.data).toEqual({ content: "Hello R2" });
  });

  test("parameter values containing ${refs} are not re-expanded", async () => {
    const dashboard = await generator.dashboards.create({
      variables: {
        payload: "outer ${inner}",
        inner: "INJECTED",
      },
    });
    const widget = await generator.dashboards.createWidget(dashboard.id, {
      typeId: "text",
      config: { content: "Value: ${payload}" },
    });
    const settled = await generator.dashboards.waitUntilWidgetSettled({
      dashboardId: dashboard.id,
      widgetId: widget.id,
    });
    expect(settled.calculationStatus).toEqual("ready");
    expect(settled.data).toEqual({ content: "Value: outer ${inner}" });
  });

  test("expression-like ${refs} are not evaluated", async () => {
    const dashboard = await generator.dashboards.create({
      variables: { a: 1, b: 2 },
    });
    const widget = await generator.dashboards.createWidget(dashboard.id, {
      typeId: "text",
      config: { content: "Sum ${a+b}" },
    });
    const settled = await generator.dashboards.waitUntilWidgetSettled({
      dashboardId: dashboard.id,
      widgetId: widget.id,
    });
    expect(settled.calculationStatus).toEqual("ready");
    expect(settled.data).toEqual({ content: "Sum ${a+b}" });
  });

  test("moves widgets with gap-based priority and rebalances when needed", async () => {
    const dashboard = await generator.dashboards.create({
      title: "Rank board",
    });
    const first = await generator.dashboards.createWidget(dashboard.id, {
      typeId: "text",
      title: "First",
      config: { content: "a" },
    });
    const second = await generator.dashboards.createWidget(dashboard.id, {
      typeId: "text",
      title: "Second",
      config: { content: "b" },
    });
    const third = await generator.dashboards.createWidget(dashboard.id, {
      typeId: "text",
      title: "Third",
      config: { content: "c" },
    });

    expect(first.priority).toEqual(1000);
    expect(second.priority).toEqual(2000);
    expect(third.priority).toEqual(3000);

    const movedUp = await client.moveDashboardWidget({
      params: { dashboardId: dashboard.id, widgetId: third.id },
      body: { placement: "before", relativeToWidgetId: first.id },
    });
    expect(movedUp.status).toEqual(200);
    if (movedUp.status !== 200) {
      return;
    }
    expect(movedUp.body.widgets.map((w) => w.id)).toEqual([
      third.id,
      first.id,
      second.id,
    ]);
    expect(movedUp.body.widgets[0]!.priority).toEqual(0);

    const between = await client.moveDashboardWidget({
      params: { dashboardId: dashboard.id, widgetId: second.id },
      body: { placement: "before", relativeToWidgetId: first.id },
    });
    expect(between.status).toEqual(200);
    if (between.status !== 200) {
      return;
    }
    expect(between.body.widgets.map((w) => w.id)).toEqual([
      third.id,
      second.id,
      first.id,
    ]);
    expect(between.body.widgets[1]!.priority).toEqual(500);

    // Keep inserting into the shrinking gap until rebalance rewrites to 1000/2000/3000.
    let detail = between.body;
    for (let i = 0; i < 20; i++) {
      const top = detail.widgets[0]!;
      const middle = detail.widgets[1]!;
      const bottom = detail.widgets[2]!;
      const response = await client.moveDashboardWidget({
        params: { dashboardId: dashboard.id, widgetId: bottom.id },
        body: { placement: "before", relativeToWidgetId: middle.id },
      });
      expect(response.status).toEqual(200);
      if (response.status !== 200) {
        return;
      }
      detail = response.body;
      if (
        detail.widgets[0]!.priority === 1000 &&
        detail.widgets[1]!.priority === 2000 &&
        detail.widgets[2]!.priority === 3000
      ) {
        expect(detail.widgets.map((w) => w.id)).toEqual([
          top.id,
          bottom.id,
          middle.id,
        ]);
        return;
      }
    }
    throw new Error("Expected a rebalance to evenly spaced priorities.");
  });

  test("recalculates text widget by copying content into data", async () => {
    const dashboard = await generator.dashboards.create({
      variables: { releaseName: "R1" },
    });
    const widget = await generator.dashboards.createWidget(dashboard.id, {
      typeId: "text",
      config: { content: "Release ${releaseName}" },
    });

    const enqueued = await client.recalculateDashboardWidget({
      params: { dashboardId: dashboard.id, widgetId: widget.id },
    });
    expect(enqueued.status).toEqual(202);

    const settled = await generator.dashboards.waitUntilWidgetSettled({
      dashboardId: dashboard.id,
      widgetId: widget.id,
    });
    expect(settled.calculationStatus).toEqual("ready");
    expect(settled.data).toEqual({ content: "Release R1" });
    expect(settled.isCalculating).toEqual(false);
    expect(settled.calculatedTimestamp).not.toEqual(null);
  });

  test("unique-test-status-counts respects test filters and uniqueness", async () => {
    const launch = await generator.launches.create();
    const correlationA = newUuidV7();
    const correlationB = newUuidV7();
    const argsHash = newUuidV7();
    const passed = DEFAULT_TEST_STATUSES.PASSED.id;
    const failed = DEFAULT_TEST_STATUSES.FAILED.id;

    await generator.tests.createTest({
      launchId: launch.id,
      statusId: passed,
      testCaseId: correlationA,
      parametersHash: argsHash,
      attributes: [{ key: "suite", value: "smoke" }],
    });
    await generator.tests.createTest({
      launchId: launch.id,
      statusId: failed,
      testCaseId: correlationA,
      parametersHash: argsHash,
      attributes: [{ key: "suite", value: "smoke" }],
    });
    await generator.tests.createTest({
      launchId: launch.id,
      statusId: passed,
      testCaseId: correlationB,
      parametersHash: argsHash,
      attributes: [{ key: "suite", value: "smoke" }],
    });
    await generator.tests.createTest({
      launchId: launch.id,
      statusId: failed,
      testCaseId: newUuidV7(),
      parametersHash: argsHash,
      attributes: [{ key: "suite", value: "regression" }],
    });

    const dashboard = await generator.dashboards.create({ variables: {} });
    const widget = await generator.dashboards.createWidget(dashboard.id, {
      typeId: "unique-test-status-counts",
      config: {
        entityTypes: ["test"],
        attributes: [{ key: "suite", value: "smoke" }],
        uniqueness: "params",
      },
    });

    await client.recalculateDashboardWidget({
      params: { dashboardId: dashboard.id, widgetId: widget.id },
    });
    const settled = await generator.dashboards.waitUntilWidgetSettled({
      dashboardId: dashboard.id,
      widgetId: widget.id,
    });

    expect(settled.calculationStatus).toEqual("ready");
    expect(settled.data).not.toEqual(null);
    expect(typeof settled.data).toEqual("object");
    const payload = settled.data as {
      attributes: Array<{ key?: string; value: string }>;
      uniqueness: string;
      entityTypes: string[] | null;
      counts: Array<{
        entityType: string;
        statusId: string | null;
        count: number;
      }>;
    };
    expect(payload.uniqueness).toEqual("params");
    expect(payload.entityTypes).toEqual(["test"]);
    expect(payload.attributes).toEqual([{ key: "suite", value: "smoke" }]);
    expect(Array.isArray(payload.counts)).toEqual(true);
    const total = payload.counts.reduce((sum, row) => sum + row.count, 0);
    expect(total).toEqual(2);
    expect(payload.counts.every((row) => row.entityType === "test")).toEqual(
      true,
    );
  });

  test("unique-test-status-counts uniqueness=testCaseId ignores parameters", async () => {
    const launch = await generator.launches.create();
    const testCaseId = newUuidV7();
    const attributes = [{ key: "suite", value: "case-only" }];
    await generator.tests.createTest({
      launchId: launch.id,
      statusId: DEFAULT_TEST_STATUSES.PASSED.id,
      testCaseId,
      parametersHash: newUuidV7(),
      attributes,
    });
    await generator.tests.createTest({
      launchId: launch.id,
      statusId: DEFAULT_TEST_STATUSES.FAILED.id,
      testCaseId,
      parametersHash: newUuidV7(),
      attributes,
    });

    const dashboard = await generator.dashboards.create({ variables: {} });
    const widget = await generator.dashboards.createWidget(dashboard.id, {
      typeId: "unique-test-status-counts",
      config: {
        entityTypes: ["test"],
        attributes,
        uniqueness: "testCaseId",
      },
    });

    await client.recalculateDashboardWidget({
      params: { dashboardId: dashboard.id, widgetId: widget.id },
    });
    const settled = await generator.dashboards.waitUntilWidgetSettled({
      dashboardId: dashboard.id,
      widgetId: widget.id,
    });

    expect(settled.calculationStatus).toEqual("ready");
    const payload = settled.data as {
      uniqueness: string;
      counts: Array<{ count: number }>;
    };
    expect(payload.uniqueness).toEqual("testCaseId");
    expect(payload.counts.reduce((sum, row) => sum + row.count, 0)).toEqual(1);
  });

  test("unique-test-status-counts counts only setup entities", async () => {
    const launch = await generator.launches.create();
    const attributes = [{ key: "run", value: launch.id }];
    const args = {
      launchId: launch.id,
      statusId: DEFAULT_TEST_STATUSES.FAILED.id,
      attributes,
    };
    await generator.tests.createSetup(args);
    await generator.tests.createTest(args);
    await generator.tests.createTeardown(args);

    const dashboard = await generator.dashboards.create({ variables: {} });
    const widget = await generator.dashboards.createWidget(dashboard.id, {
      typeId: "unique-test-status-counts",
      config: { entityTypes: ["setup"], attributes, uniqueness: "params" },
    });

    await client.recalculateDashboardWidget({
      params: { dashboardId: dashboard.id, widgetId: widget.id },
    });
    const settled = await generator.dashboards.waitUntilWidgetSettled({
      dashboardId: dashboard.id,
      widgetId: widget.id,
    });

    expect(settled.calculationStatus).toEqual("ready");
    const payload = settled.data as {
      counts: Array<{ entityType: string; count: number }>;
    };
    expect(payload.counts.map((row) => [row.entityType, row.count])).toEqual([
      ["setup", 1],
    ]);
  });

  test("unique-test-status-counts data snapshots resolved attribute vars", async () => {
    const launch = await generator.launches.create();
    await generator.tests.createTest({
      launchId: launch.id,
      statusId: DEFAULT_TEST_STATUSES.PASSED.id,
      attributes: [{ key: "version", value: "1.2.3" }],
    });
    await generator.tests.createTest({
      launchId: launch.id,
      statusId: DEFAULT_TEST_STATUSES.FAILED.id,
      attributes: [{ key: "version", value: "9.9.9" }],
    });

    const dashboard = await generator.dashboards.create({
      variables: { version: "1.2.3" },
    });
    const widget = await generator.dashboards.createWidget(dashboard.id, {
      typeId: "unique-test-status-counts",
      config: {
        entityTypes: ["test"],
        attributes: [{ key: "version", value: "${version}" }],
        uniqueness: "params",
      },
    });

    await client.recalculateDashboardWidget({
      params: { dashboardId: dashboard.id, widgetId: widget.id },
    });
    const settled = await generator.dashboards.waitUntilWidgetSettled({
      dashboardId: dashboard.id,
      widgetId: widget.id,
    });

    expect(settled.calculationStatus).toEqual("ready");
    expect(settled.config).toEqual({
      entityTypes: ["test"],
      attributes: [{ key: "version", value: "${version}" }],
      uniqueness: "params",
    });
    const payload = settled.data as {
      attributes: Array<{ key?: string; value: string }>;
      counts: Array<{ count: number }>;
    };
    expect(payload.attributes).toEqual([{ key: "version", value: "1.2.3" }]);
    expect(payload.counts.reduce((sum, row) => sum + row.count, 0)).toEqual(1);
  });

  test("status-dynamics counts each named filter independently", async () => {
    const launch = await generator.launches.create();
    const passed = DEFAULT_TEST_STATUSES.PASSED.id;
    const failed = DEFAULT_TEST_STATUSES.FAILED.id;
    const sharedCase = newUuidV7();
    const argsHash = newUuidV7();

    await generator.tests.createTest({
      launchId: launch.id,
      statusId: passed,
      testCaseId: sharedCase,
      parametersHash: argsHash,
      attributes: [{ key: "version", value: "1.2.3" }],
    });
    await generator.tests.createTest({
      launchId: launch.id,
      statusId: failed,
      testCaseId: sharedCase,
      parametersHash: argsHash,
      attributes: [{ key: "version", value: "1.3.0" }],
    });
    await generator.tests.createTest({
      launchId: launch.id,
      statusId: passed,
      testCaseId: newUuidV7(),
      parametersHash: argsHash,
      attributes: [{ key: "version", value: "1.3.0" }],
    });
    await generator.tests.createTest({
      launchId: launch.id,
      statusId: failed,
      attributes: [{ key: "version", value: "9.9.9" }],
    });

    const dashboard = await generator.dashboards.create({ variables: {} });
    const widget = await generator.dashboards.createWidget(dashboard.id, {
      typeId: "status-dynamics",
      config: {
        filters: [
          {
            name: "1.2.3",
            entityTypes: ["test"],
            attributes: [{ key: "version", value: "1.2.3" }],
            uniqueness: "params",
          },
          {
            name: "1.3.0",
            entityTypes: ["test"],
            attributes: [{ key: "version", value: "1.3.0" }],
            uniqueness: "params",
          },
        ],
      },
    });

    await client.recalculateDashboardWidget({
      params: { dashboardId: dashboard.id, widgetId: widget.id },
    });
    const settled = await generator.dashboards.waitUntilWidgetSettled({
      dashboardId: dashboard.id,
      widgetId: widget.id,
    });

    expect(settled.calculationStatus).toEqual("ready");
    expect(settled.data).not.toEqual(null);
    const payload = settled.data as {
      filters: Array<{
        name: string;
        uniqueness: string;
        entityTypes: string[] | null;
        attributes: Array<{ key?: string; value: string }>;
        counts: Array<{ statusId: string | null; count: number }>;
      }>;
      statuses: Array<{ id: string }>;
      statusGroups: Array<{ id: string }>;
    };
    expect(payload.filters.map((filter) => filter.name)).toEqual([
      "1.2.3",
      "1.3.0",
    ]);
    const first = payload.filters[0];
    const second = payload.filters[1];
    expect(first).not.toEqual(undefined);
    expect(second).not.toEqual(undefined);
    if (first === undefined || second === undefined) {
      return;
    }
    expect(first.uniqueness).toEqual("params");
    expect(first.entityTypes).toEqual(["test"]);
    expect(first.attributes).toEqual([{ key: "version", value: "1.2.3" }]);
    expect(first.counts.reduce((sum, row) => sum + row.count, 0)).toEqual(1);
    expect(first.counts.find((row) => row.statusId === passed)?.count).toEqual(
      1,
    );
    expect(second.counts.reduce((sum, row) => sum + row.count, 0)).toEqual(2);
    expect(second.counts.find((row) => row.statusId === failed)?.count).toEqual(
      1,
    );
    expect(second.counts.find((row) => row.statusId === passed)?.count).toEqual(
      1,
    );
    expect(payload.statuses.some((status) => status.id === passed)).toEqual(
      true,
    );
    expect(payload.statusGroups.length > 0).toEqual(true);
  });

  test("status-dynamics data snapshots resolved attribute vars", async () => {
    const launch = await generator.launches.create();
    await generator.tests.createTest({
      launchId: launch.id,
      statusId: DEFAULT_TEST_STATUSES.PASSED.id,
      attributes: [{ key: "version", value: "1.2.3" }],
    });
    await generator.tests.createTest({
      launchId: launch.id,
      statusId: DEFAULT_TEST_STATUSES.FAILED.id,
      attributes: [{ key: "version", value: "1.3.0" }],
    });

    const dashboard = await generator.dashboards.create({
      variables: { previous: "1.2.3", current: "1.3.0" },
    });
    const widget = await generator.dashboards.createWidget(dashboard.id, {
      typeId: "status-dynamics",
      config: {
        filters: [
          {
            name: "Previous",
            entityTypes: ["test"],
            attributes: [{ key: "version", value: "${previous}" }],
            uniqueness: "params",
          },
          {
            name: "Current",
            entityTypes: ["test"],
            attributes: [{ key: "version", value: "${current}" }],
            uniqueness: "params",
          },
        ],
      },
    });

    await client.recalculateDashboardWidget({
      params: { dashboardId: dashboard.id, widgetId: widget.id },
    });
    const settled = await generator.dashboards.waitUntilWidgetSettled({
      dashboardId: dashboard.id,
      widgetId: widget.id,
    });

    expect(settled.calculationStatus).toEqual("ready");
    expect(settled.config).toEqual({
      filters: [
        {
          name: "Previous",
          entityTypes: ["test"],
          attributes: [{ key: "version", value: "${previous}" }],
          uniqueness: "params",
        },
        {
          name: "Current",
          entityTypes: ["test"],
          attributes: [{ key: "version", value: "${current}" }],
          uniqueness: "params",
        },
      ],
    });
    const payload = settled.data as {
      filters: Array<{
        attributes: Array<{ key?: string; value: string }>;
        counts: Array<{ count: number }>;
      }>;
    };
    expect(payload.filters[0]?.attributes).toEqual([
      { key: "version", value: "1.2.3" },
    ]);
    expect(payload.filters[1]?.attributes).toEqual([
      { key: "version", value: "1.3.0" },
    ]);
    expect(
      payload.filters[0]?.counts.reduce((sum, row) => sum + row.count, 0),
    ).toEqual(1);
    expect(
      payload.filters[1]?.counts.reduce((sum, row) => sum + row.count, 0),
    ).toEqual(1);
  });

  test("status-transitions matches unique tests and keeps directed status changes", async () => {
    const launch = await generator.launches.create();
    const passed = DEFAULT_TEST_STATUSES.PASSED.id;
    const failed = DEFAULT_TEST_STATUSES.FAILED.id;
    const argsHash = newUuidV7();
    const passToFail = newUuidV7();
    const failToPass = newUuidV7();
    const unchanged = newUuidV7();
    const appeared = newUuidV7();
    const disappeared = newUuidV7();

    await generator.tests.createTest({
      launchId: launch.id,
      statusId: failed,
      testCaseId: passToFail,
      parametersHash: argsHash,
      attributes: [{ key: "version", value: "1.2.3" }],
    });
    await generator.tests.createTest({
      launchId: launch.id,
      statusId: passed,
      testCaseId: passToFail,
      parametersHash: argsHash,
      attributes: [{ key: "version", value: "1.2.3" }],
    });
    await generator.tests.createTest({
      launchId: launch.id,
      statusId: failed,
      testCaseId: passToFail,
      parametersHash: argsHash,
      attributes: [{ key: "version", value: "1.3.0" }],
    });
    await generator.tests.createTest({
      launchId: launch.id,
      statusId: failed,
      testCaseId: failToPass,
      parametersHash: argsHash,
      attributes: [{ key: "version", value: "1.2.3" }],
    });
    await generator.tests.createTest({
      launchId: launch.id,
      statusId: passed,
      testCaseId: failToPass,
      parametersHash: argsHash,
      attributes: [{ key: "version", value: "1.3.0" }],
    });
    await generator.tests.createTest({
      launchId: launch.id,
      statusId: passed,
      testCaseId: unchanged,
      parametersHash: argsHash,
      attributes: [{ key: "version", value: "1.2.3" }],
    });
    await generator.tests.createTest({
      launchId: launch.id,
      statusId: passed,
      testCaseId: unchanged,
      parametersHash: argsHash,
      attributes: [{ key: "version", value: "1.3.0" }],
    });
    await generator.tests.createTest({
      launchId: launch.id,
      statusId: passed,
      testCaseId: appeared,
      parametersHash: argsHash,
      attributes: [{ key: "version", value: "1.3.0" }],
    });
    await generator.tests.createTest({
      launchId: launch.id,
      statusId: passed,
      testCaseId: disappeared,
      parametersHash: argsHash,
      attributes: [{ key: "version", value: "1.2.3" }],
    });

    const dashboard = await generator.dashboards.create({ variables: {} });
    const widget = await generator.dashboards.createWidget(dashboard.id, {
      typeId: "status-transitions",
      config: {
        filters: [
          {
            name: "1.2.3",
            entityTypes: ["test"],
            attributes: [{ key: "version", value: "1.2.3" }],
            uniqueness: "params",
          },
          {
            name: "1.3.0",
            entityTypes: ["test"],
            attributes: [{ key: "version", value: "1.3.0" }],
            uniqueness: "params",
          },
        ],
      },
    });

    await client.recalculateDashboardWidget({
      params: { dashboardId: dashboard.id, widgetId: widget.id },
    });
    const settled = await generator.dashboards.waitUntilWidgetSettled({
      dashboardId: dashboard.id,
      widgetId: widget.id,
    });

    expect(settled.calculationStatus).toEqual("ready");
    expect(settled.data).not.toEqual(null);
    const payload = settled.data as {
      filters: Array<{
        name: string;
        uniqueness: string;
        entityTypes: string[] | null;
        attributes: Array<{ key?: string; value: string }>;
      }>;
      statuses: Array<{ id: string }>;
      statusGroups: Array<{ id: string }>;
      transitions: Array<{
        entityType: string;
        kind: string;
        fromStatusId: string | null;
        toStatusId: string | null;
        count: number;
      }>;
    };
    expect(payload.filters.map((filter) => filter.name)).toEqual([
      "1.2.3",
      "1.3.0",
    ]);
    expect(payload.filters[0]?.uniqueness).toEqual("params");
    expect(payload.filters[0]?.entityTypes).toEqual(["test"]);
    expect(payload.filters[0]?.attributes).toEqual([
      { key: "version", value: "1.2.3" },
    ]);
    expect(payload.filters[1]?.attributes).toEqual([
      { key: "version", value: "1.3.0" },
    ]);

    const countOf = (
      kind: string,
      fromStatusId: string | null,
      toStatusId: string | null,
    ) =>
      payload.transitions.find(
        (row) =>
          row.entityType === "test" &&
          row.kind === kind &&
          row.fromStatusId === fromStatusId &&
          row.toStatusId === toStatusId,
      )?.count;
    expect(countOf("changed", passed, failed)).toEqual(1);
    expect(countOf("changed", failed, passed)).toEqual(1);
    expect(countOf("unchanged", passed, passed)).toEqual(1);
    expect(countOf("appeared", null, passed)).toEqual(1);
    expect(countOf("disappeared", passed, null)).toEqual(1);
    expect(payload.statuses.some((status) => status.id === passed)).toEqual(
      true,
    );
    expect(payload.statusGroups.length > 0).toEqual(true);
  });

  test("status-transitions data snapshots resolved attribute vars", async () => {
    const launch = await generator.launches.create();
    const sharedCase = newUuidV7();
    const argsHash = newUuidV7();
    await generator.tests.createTest({
      launchId: launch.id,
      statusId: DEFAULT_TEST_STATUSES.PASSED.id,
      testCaseId: sharedCase,
      parametersHash: argsHash,
      attributes: [{ key: "version", value: "1.2.3" }],
    });
    await generator.tests.createTest({
      launchId: launch.id,
      statusId: DEFAULT_TEST_STATUSES.FAILED.id,
      testCaseId: sharedCase,
      parametersHash: argsHash,
      attributes: [{ key: "version", value: "1.3.0" }],
    });

    const dashboard = await generator.dashboards.create({
      variables: { previous: "1.2.3", current: "1.3.0" },
    });
    const widget = await generator.dashboards.createWidget(dashboard.id, {
      typeId: "status-transitions",
      config: {
        filters: [
          {
            name: "Previous",
            entityTypes: ["test"],
            attributes: [{ key: "version", value: "${previous}" }],
            uniqueness: "params",
          },
          {
            name: "Current",
            entityTypes: ["test"],
            attributes: [{ key: "version", value: "${current}" }],
            uniqueness: "params",
          },
        ],
      },
    });

    await client.recalculateDashboardWidget({
      params: { dashboardId: dashboard.id, widgetId: widget.id },
    });
    const settled = await generator.dashboards.waitUntilWidgetSettled({
      dashboardId: dashboard.id,
      widgetId: widget.id,
    });

    expect(settled.calculationStatus).toEqual("ready");
    expect(settled.config).toEqual({
      filters: [
        {
          name: "Previous",
          entityTypes: ["test"],
          attributes: [{ key: "version", value: "${previous}" }],
          uniqueness: "params",
        },
        {
          name: "Current",
          entityTypes: ["test"],
          attributes: [{ key: "version", value: "${current}" }],
          uniqueness: "params",
        },
      ],
    });
    const payload = settled.data as {
      filters: Array<{
        attributes: Array<{ key?: string; value: string }>;
      }>;
      transitions: Array<{
        kind: string;
        fromStatusId: string | null;
        toStatusId: string | null;
        count: number;
      }>;
    };
    expect(payload.filters[0]?.attributes).toEqual([
      { key: "version", value: "1.2.3" },
    ]);
    expect(payload.filters[1]?.attributes).toEqual([
      { key: "version", value: "1.3.0" },
    ]);
    expect(
      payload.transitions.find(
        (row) =>
          row.kind === "changed" &&
          row.fromStatusId === DEFAULT_TEST_STATUSES.PASSED.id &&
          row.toStatusId === DEFAULT_TEST_STATUSES.FAILED.id,
      )?.count,
    ).toEqual(1);
  });

  test("status-transitions fails when the two filters use different uniqueness", async () => {
    const dashboard = await generator.dashboards.create({ variables: {} });
    const widget = await generator.dashboards.createWidget(dashboard.id, {
      typeId: "status-transitions",
      config: {
        filters: [
          {
            name: "From",
            entityTypes: ["test"],
            attributes: [],
            uniqueness: "params",
          },
          {
            name: "To",
            entityTypes: ["test"],
            attributes: [],
            uniqueness: "overall",
          },
        ],
      },
    });

    await client.recalculateDashboardWidget({
      params: { dashboardId: dashboard.id, widgetId: widget.id },
    });
    const settled = await generator.dashboards.waitUntilWidgetSettled({
      dashboardId: dashboard.id,
      widgetId: widget.id,
    });

    expect(settled.calculationStatus).toEqual("failed");
    expect(settled.calculationError).toEqual(
      "Both filters must use the same uniqueness.",
    );
  });

  test("recalculate-all skips disabled widgets", async () => {
    const dashboard = await generator.dashboards.create({
      variables: { releaseName: "R2" },
    });
    const enabled = await generator.dashboards.createWidget(dashboard.id, {
      typeId: "text",
      title: "Enabled",
      config: { content: "Enabled ${releaseName}" },
    });
    const disabled = await generator.dashboards.createWidget(dashboard.id, {
      typeId: "text",
      title: "Disabled",
      config: { content: "Disabled ${releaseName}" },
      disabled: true,
    });

    const response = await client.recalculateDashboard({
      params: { id: dashboard.id },
    });
    expect(response.status).toEqual(202);

    const enabledSettled = await generator.dashboards.waitUntilWidgetSettled({
      dashboardId: dashboard.id,
      widgetId: enabled.id,
    });
    expect(enabledSettled.calculationStatus).toEqual("ready");
    expect(enabledSettled.data).toEqual({ content: "Enabled R2" });

    const disabledRead = await client.readDashboardWidget({
      params: { dashboardId: dashboard.id, widgetId: disabled.id },
    });
    expect(disabledRead.status).toEqual(200);
    if (disabledRead.status !== 200) {
      return;
    }
    expect(disabledRead.body.calculationStatus).toEqual("idle");
    expect(disabledRead.body.data).toEqual(null);
  });

  test("fails calculation when dashboard parameter is missing", async () => {
    const dashboard = await generator.dashboards.create({ variables: {} });
    const widget = await generator.dashboards.createWidget(dashboard.id, {
      typeId: "text",
      config: { content: "Hello ${missingName}" },
    });

    await client.recalculateDashboardWidget({
      params: { dashboardId: dashboard.id, widgetId: widget.id },
    });
    const settled = await generator.dashboards.waitUntilWidgetSettled({
      dashboardId: dashboard.id,
      widgetId: widget.id,
    });
    expect(settled.calculationStatus).toEqual("failed");
    expect(settled.calculationError).toEqual(
      'Unknown dashboard parameter "missingName".',
    );
  });
});
