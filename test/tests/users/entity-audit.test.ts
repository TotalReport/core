import { newUuidV7 } from "@total-report/core-entities-generator/utils";
import { expect } from "earl";
import { before, describe, test } from "mocha";
import { loginVerifiedTestUser } from "../../tools/auth.js";
import type { VerifiedTestUserSession } from "../../tools/auth.js";
import { publicClient } from "../../tools/client.js";

type Audit = {
  createdTimestamp: string | Date;
  createdByUserId: number | null;
  updatedTimestamp: string | Date;
  updatedByUserId: number | null;
};

let creator: VerifiedTestUserSession;
let editor: VerifiedTestUserSession;

const pause = () => new Promise((resolve) => setTimeout(resolve, 10));
const time = (value: string | Date) => new Date(value).getTime();

function ok<T extends { status: number; body: unknown }, S extends T["status"]>(
  response: T,
  status: S,
): Extract<T, { status: S }>["body"] {
  if (response.status !== status) {
    throw new Error(
      `Expected status ${status}, got ${response.status}: ${JSON.stringify(response.body)}`,
    );
  }
  return response.body as Extract<T, { status: S }>["body"];
}

function audit(entity: Audit): Audit {
  return {
    createdTimestamp: new Date(entity.createdTimestamp).toISOString(),
    createdByUserId: entity.createdByUserId,
    updatedTimestamp: new Date(entity.updatedTimestamp).toISOString(),
    updatedByUserId: entity.updatedByUserId,
  };
}

function expectCreated(entity: Audit, userId = creator.userId) {
  expect(entity.createdByUserId).toEqual(userId);
  expect(Math.abs(Date.now() - time(entity.createdTimestamp)) < 60_000).toEqual(
    true,
  );
  expect(entity.updatedByUserId).toEqual(userId);
  expect(Math.abs(Date.now() - time(entity.updatedTimestamp)) < 60_000).toEqual(
    true,
  );
}

function expectUpdated(
  beforeUpdate: Audit,
  afterUpdate: Audit,
  userId: number,
) {
  expect(afterUpdate.createdByUserId).toEqual(beforeUpdate.createdByUserId);
  expect(time(afterUpdate.createdTimestamp)).toEqual(
    time(beforeUpdate.createdTimestamp),
  );
  expect(afterUpdate.updatedByUserId).toEqual(userId);
  expect(
    time(afterUpdate.updatedTimestamp) > time(beforeUpdate.updatedTimestamp),
  ).toEqual(true);
}

describe("entity creation and update metadata", () => {
  before(async () => {
    creator = await loginVerifiedTestUser();
    editor = await loginVerifiedTestUser();
  });

  test("records launch creation, attribute-only updates, and ignores empty patches", async () => {
    const launch = await creator.generator.launches.create();
    expectCreated(launch);

    const empty = ok(
      await editor.client.patchLaunch({ params: { id: launch.id }, body: {} }),
      200,
    );
    expect(audit(empty)).toEqual(audit(launch));

    await pause();
    const updated = ok(
      await editor.client.patchLaunch({
        params: { id: launch.id },
        body: { attributes: [{ key: "env", value: "prod" }] },
      }),
      200,
    );
    expectUpdated(launch, updated, editor.userId);

    const read = ok(
      await creator.client.readLaunch({ params: { id: launch.id } }),
      200,
    );
    expect(audit(read)).toEqual(audit(updated));

    await pause();
    const renamed = ok(
      await creator.client.patchLaunch({
        params: { id: launch.id },
        body: { name: "Renamed launch" },
      }),
      200,
    );
    expectUpdated(updated, renamed, creator.userId);
  });

  test("does not allow clients to set the creator or updater", async () => {
    const id = newUuidV7();
    const created = await creator.client.createLaunch({
      body: {
        id,
        name: "Spoofed creator",
        startedTimestamp: new Date(),
        createdTimestamp: "2000-01-01T00:00:00.000Z",
        createdByUserId: editor.userId,
        updatedByUserId: editor.userId,
      } as never,
    });
    if (created.status === 201) {
      expectCreated(created.body);
      const patched = await creator.client.patchLaunch({
        params: { id },
        body: {
          createdTimestamp: "2000-01-01T00:00:00.000Z",
          createdByUserId: editor.userId,
        } as never,
      });
      expect([200, 400].includes(patched.status)).toEqual(true);
      const read = ok(await creator.client.readLaunch({ params: { id } }), 200);
      expect(read.createdByUserId).toEqual(creator.userId);
      expect(time(read.createdTimestamp)).toEqual(
        time(created.body.createdTimestamp),
      );
      expect(read.updatedByUserId).toEqual(creator.userId);
    } else {
      expect(created.status).toEqual(400);
    }
  });

  test("records tests, steps, errors, artifacts, and attachments", async () => {
    const launch = await creator.generator.launches.create();
    const entity = await creator.generator.tests.createTest({
      launchId: launch.id,
    });
    expectCreated(entity);
    const step = await creator.generator.testSteps.create({
      testId: entity.id,
    });
    expectCreated(step);
    const error = await creator.generator.testErrors.create({
      testId: entity.id,
      name: "AssertionError",
      message: "Expected values to match",
      createdTimestamp: new Date(),
    });
    expectCreated(error);
    const reportedAt = new Date("2024-01-01T00:00:00.000Z");
    const historicalError = await creator.generator.testErrors.create({
      testId: entity.id,
      name: "HistoricalError",
      message: "Previously reported error",
      createdTimestamp: reportedAt,
    });
    expect(time(historicalError.createdTimestamp)).toEqual(
      reportedAt.getTime(),
    );

    const typeId = `audit${Date.now().toString(36)}`;
    const artifactType = ok(
      await creator.client.createArtifactType({
        body: { id: typeId, title: "Audit", schema: { type: "object" } },
      }),
      201,
    );
    expectCreated(artifactType);
    const artifact = ok(
      await creator.client.createTestArtifact({
        body: {
          id: newUuidV7(),
          testId: entity.id,
          typeId,
          name: "Result",
          payload: {},
          attributes: [],
        },
      }),
      201,
    );
    expectCreated(artifact);
    const attachment = ok(
      await creator.client.createTestAttachment({
        body: {
          id: newUuidV7(),
          testId: entity.id,
          name: "note.txt",
          file: new File(["audit"], "note.txt", { type: "text/plain" }),
        },
      }),
      201,
    );
    expectCreated(attachment);

    const parent = ok(
      await creator.client.readLaunch({ params: { id: launch.id } }),
      200,
    );
    expect(audit(parent)).toEqual(audit(launch));

    await pause();
    const updatedTest = ok(
      await editor.client.patchTest({
        params: { id: entity.id },
        body: { attributes: [{ key: "env", value: "prod" }] },
      }),
      200,
    );
    expectUpdated(entity, updatedTest, editor.userId);

    const updatedStep = ok(
      await editor.client.patchTestStep({
        params: { id: step.id },
        body: { name: "Renamed step" },
      }),
      200,
    );
    expectUpdated(step, updatedStep, editor.userId);

    const updatedType = ok(
      await editor.client.patchArtifactType({
        params: { id: typeId },
        body: { title: "Updated audit" },
      }),
      200,
    );
    expectUpdated(artifactType, updatedType, editor.userId);

    expect(
      audit(
        ok(await creator.client.readTest({ params: { id: entity.id } }), 200),
      ),
    ).toEqual(audit(updatedTest));
    expect(
      audit(
        ok(await creator.client.readTestStep({ params: { id: step.id } }), 200),
      ),
    ).toEqual(audit(updatedStep));
    expect(
      audit(
        ok(
          await creator.client.readTestError({ params: { id: error.id } }),
          200,
        ),
      ),
    ).toEqual(audit(error));
    expect(
      audit(
        ok(
          await creator.client.readTestArtifact({
            params: { id: artifact.id },
          }),
          200,
        ),
      ),
    ).toEqual(audit(artifact));
    expect(
      audit(
        ok(
          await creator.client.readTestAttachment({
            params: { id: attachment.id },
          }),
          200,
        ),
      ),
    ).toEqual(audit(attachment));
  });

  test("records code languages and attachment storages", async () => {
    const suffix = Date.now().toString(36);
    const language = ok(
      await creator.client.createCodeLanguage({
        body: {
          id: `audit${suffix}`,
          label: "Audit language",
          separators: ["."],
          headSeparator: ".",
          methodRule: "last",
          stripCalls: true,
          stripIndexes: false,
          parameterStyle: "call",
          nullLiteral: "null",
          trueLiteral: "true",
          falseLiteral: "false",
        },
      }),
      201,
    );
    expectCreated(language);

    const storage = ok(
      await creator.client.createAttachmentStorage({
        body: {
          id: `audit-${suffix}`,
          typeId: "filesystem",
          settings: { path: "/data/attachments-audit" },
          maxUploadBytes: 1024,
          enabled: false,
          priority: 300,
          skipOnError: false,
        },
      }),
      201,
    );
    expectCreated(storage);

    await pause();
    expectUpdated(
      language,
      ok(
        await editor.client.patchCodeLanguage({
          params: { id: language.id },
          body: { label: "Updated language" },
        }),
        200,
      ),
      editor.userId,
    );
    expectUpdated(
      storage,
      ok(
        await editor.client.patchAttachmentStorage({
          params: { id: storage.id },
          body: { priority: 301 },
        }),
        200,
      ),
      editor.userId,
    );

    const builtin = ok(
      await creator.client.readCodeLanguage({ params: { id: "java" } }),
      200,
    );
    expect(builtin.createdByUserId).toEqual(null);

    await creator.client.deleteCodeLanguage({ params: { id: language.id } });
    await creator.client.deleteAttachmentStorage({
      params: { id: storage.id },
    });
  });

  test("tracks issues and test-issue links independently and ignores stale reports", async () => {
    const firstTest = await creator.generator.tests.createTest({});
    const secondTest = await creator.generator.tests.createTest({});
    const report = {
      testId: firstTest.id,
      issueId: `AUDIT-${newUuidV7()}`,
      name: "Issue",
      url: "https://example.com/issues/1",
      status: "reproduced" as const,
      updatedTimestamp: "2024-01-02T00:00:00.000Z",
    };
    const link = await creator.generator.issues.report(report);
    expectCreated(link);
    const readIssue = async () =>
      ok(
        await creator.client.readIssue({ params: { id: report.issueId } }),
        200,
      );
    const initial = await readIssue();
    expect(initial.createdByUserId).toEqual(creator.userId);
    expect(initial.updatedByUserId).toEqual(creator.userId);
    expect(time(initial.updatedTimestamp)).toEqual(
      time(report.updatedTimestamp),
    );

    await pause();
    const repeated = await editor.generator.issues.report(report);
    expect(audit(repeated)).toEqual(audit(link));

    const stale = await editor.generator.issues.report({
      ...report,
      name: "Stale",
      updatedTimestamp: "2024-01-01T00:00:00.000Z",
    });
    expect(audit(stale)).toEqual(audit(link));
    expect(audit(await readIssue())).toEqual(audit(initial));

    const newer = {
      ...report,
      name: "Newer issue",
      updatedTimestamp: "2024-01-03T00:00:00.000Z",
    };
    const sameLink = await editor.generator.issues.report(newer);
    expect(audit(sameLink)).toEqual(audit(link));
    const newerIssue = await readIssue();
    expectUpdated(initial, newerIssue, editor.userId);

    const secondLink = await editor.generator.issues.report({
      ...newer,
      testId: secondTest.id,
    });
    expectCreated(secondLink, editor.userId);

    await pause();
    const changedLink = await editor.generator.issues.report({
      ...newer,
      status: "notReproduced",
    });
    expectUpdated(link, changedLink, editor.userId);
    expect(audit(await readIssue())).toEqual(audit(newerIssue));

    await pause();
    const patchedLink = ok(
      await creator.client.patchTestIssue({
        params: { id: link.id },
        body: { status: "unknown" },
      }),
      200,
    );
    expectUpdated(changedLink, patchedLink, creator.userId);

    await pause();
    const patchedIssue = ok(
      await creator.client.patchIssue({
        params: { id: report.issueId },
        body: { name: "Manually updated" },
      }),
      200,
    );
    expectUpdated(newerIssue, patchedIssue, creator.userId);

    const links = ok(
      await creator.client.findTestIssues({ query: { testId: firstTest.id } }),
      200,
    );
    expect(audit(links.items[0])).toEqual(audit(patchedLink));
  });

  test("records dashboard and widget changes while recalculation preserves them", async () => {
    const dashboard = await creator.generator.dashboards.create();
    expectCreated(dashboard);

    await pause();
    const widget = await editor.generator.dashboards.createWidget(
      dashboard.id,
      {
        typeId: "text",
        title: "Notes",
        config: { content: "hello" },
      },
    );
    expectCreated(widget, editor.userId);
    expectUpdated(
      dashboard,
      await creator.generator.dashboards.read(dashboard.id),
      editor.userId,
    );

    const params = { dashboardId: dashboard.id, widgetId: widget.id };
    await creator.generator.dashboards.waitUntilWidgetSettled(params);
    await pause();
    const updated = ok(
      await creator.client.patchDashboardWidget({
        params,
        body: { title: "Updated notes" },
      }),
      200,
    );
    expectUpdated(widget, updated, creator.userId);
    await creator.generator.dashboards.waitUntilWidgetSettled(params);
    const beforeRecalc = await creator.generator.dashboards.read(dashboard.id);

    await pause();
    const recalculated = ok(
      await editor.client.recalculateDashboardWidget({ params }),
      202,
    );
    expect(audit(recalculated)).toEqual(audit(updated));
    const settled =
      await creator.generator.dashboards.waitUntilWidgetSettled(params);
    expect(audit(settled)).toEqual(audit(updated));
    expect(
      audit(await creator.generator.dashboards.read(dashboard.id)),
    ).toEqual(audit(beforeRecalc));

    await pause();
    ok(
      await editor.client.updateDashboardLayout({
        params: { id: dashboard.id },
        body: { items: [{ widgetId: widget.id, layoutW: 4, layoutH: 3 }] },
      }),
      200,
    );
    const layoutWidget = ok(
      await creator.client.readDashboardWidget({ params }),
      200,
    );
    expectUpdated(updated, layoutWidget, editor.userId);
    expectUpdated(
      beforeRecalc,
      await creator.generator.dashboards.read(dashboard.id),
      editor.userId,
    );

    await pause();
    const renamed = ok(
      await creator.client.patchDashboard({
        params: { id: dashboard.id },
        body: { title: "Renamed dashboard" },
      }),
      200,
    );
    expectUpdated(dashboard, renamed, creator.userId);

    await pause();
    const deleted = await editor.client.deleteDashboardWidget({ params });
    expect([200, 204].includes(deleted.status)).toEqual(true);
    expectUpdated(
      renamed,
      await creator.generator.dashboards.read(dashboard.id),
      editor.userId,
    );
  });
});

describe("users lookup", () => {
  before(async () => {
    creator = await loginVerifiedTestUser();
    editor = await loginVerifiedTestUser();
  });

  test("reads a user and finds several users by id without password hashes", async () => {
    const me = ok(await creator.client.me(), 200);
    const user = ok(
      await editor.client.readUser({ params: { id: creator.userId } }),
      200,
    );
    expect(user).toEqual(me);
    expect("passwordHash" in user).toEqual(false);

    const found = ok(
      await creator.client.findUsers({
        query: { id: [creator.userId, editor.userId], limit: 100 },
      }),
      200,
    );
    expect(found.items.map((item) => item.id).sort()).toEqual(
      [creator.userId, editor.userId].sort(),
    );
    expect(found.pagination.total).toEqual(2);
    expect(found.items.some((item) => "passwordHash" in item)).toEqual(false);

    const single = ok(
      await creator.client.findUsers({ query: { id: editor.userId } }),
      200,
    );
    expect(single.items.map((item) => item.id)).toEqual([editor.userId]);

    const page = ok(
      await creator.client.findUsers({
        query: {
          id: [creator.userId, editor.userId],
          limit: 1,
          offset: 1,
        },
      }),
      200,
    );
    expect(page.items.length).toEqual(1);
    expect(page.pagination.total).toEqual(2);
  });

  test("returns 404 for an unknown user and 401 without authentication", async () => {
    const missing = await creator.client.readUser({
      params: { id: 2147483647 },
    });
    expect(missing.status).toEqual(404);
    expect((await publicClient.findUsers()).status).toEqual(401);
    expect(
      (await publicClient.readUser({ params: { id: creator.userId } })).status,
    ).toEqual(401);
  });
});
