import { CoreEntititesGenerator } from "@total-report/core-entities-generator/core-entities";
import { expect } from "earl";
import { before, describe, test } from "mocha";
import { loginVerifiedTestUser } from "../../tools/auth.js";
import type { VerifiedTestUserSession } from "../../tools/auth.js";
import "../../tools/earl-extensions.js";

let client: VerifiedTestUserSession["client"];
let generator: CoreEntititesGenerator;

before(async () => {
  ({ client, generator } = await loginVerifiedTestUser());
});

const issueUrl = "https://tracker.example/browse/PROJ-1";

describe("issues", () => {
  test("stores a snapshot on first report and keeps it when a later post is older", async () => {
    const testEntity = await generator.tests.createTest({});
    const issueId = `PROJ-${testEntity.id.slice(0, 8)}`;

    const created = await client.reportTestIssue({
      body: {
        testId: testEntity.id,
        issueId,
        name: "Checkout fails",
        url: issueUrl,
        status: "reproduced",
        updatedTimestamp: new Date("2024-06-02T00:00:00.000Z").toISOString(),
        closedTimestamp: null,
        description: "Steps to see the failure",
        severity: "blocker",
      },
    });
    expect(created.status).toEqual(201);
    if (created.status !== 201) {
      return;
    }
    expect(created.body.issueId).toEqual(issueId);
    expect(created.body.name).toEqual("Checkout fails");
    expect(created.body.status).toEqual("reproduced");
    expect(created.body.description).toEqual("Steps to see the failure");
    expect(created.body.severity).toEqual("blocker");
    expect(created.body.updatedTimestamp).toEqual(expect.isCloseToNow(60_000));
    const initialIssue = await client.readIssue({ params: { id: issueId } });
    expect(initialIssue.status).toEqual(200);
    expect((initialIssue.body as { updatedTimestamp: string }).updatedTimestamp).toEqual(
      "2024-06-02T00:00:00.000Z",
    );
    expect(created.body.createdTimestamp).toBeTruthy();

    const stale = await client.reportTestIssue({
      body: {
        testId: testEntity.id,
        issueId,
        name: "Stale name",
        url: "https://tracker.example/browse/STALE",
        status: "notReproduced",
        updatedTimestamp: new Date("2024-06-01T00:00:00.000Z").toISOString(),
        closedTimestamp: new Date("2024-06-01T00:00:00.000Z").toISOString(),
        description: "stale",
        severity: "minor",
      },
    });
    expect(stale.status).toEqual(200);
    if (stale.status !== 200) {
      return;
    }
    expect(stale.body.name).toEqual("Checkout fails");
    expect(stale.body.url).toEqual(issueUrl);
    expect(stale.body.description).toEqual("Steps to see the failure");
    expect(stale.body.severity).toEqual("blocker");
    expect(stale.body.closedTimestamp).toEqual(null);
    expect(stale.body.updatedTimestamp).toEqual(expect.isCloseToNow(60_000));
    const unchangedIssue = await client.readIssue({ params: { id: issueId } });
    expect(unchangedIssue.status).toEqual(200);
    expect(
      (unchangedIssue.body as { updatedTimestamp: string }).updatedTimestamp,
    ).toEqual("2024-06-02T00:00:00.000Z");
    expect(stale.body.createdTimestamp).toEqual(created.body.createdTimestamp);
    expect(stale.body.status).toEqual("notReproduced");
  });

  test("replaces the snapshot when updatedTimestamp is later, and an empty description clears it", async () => {
    const testEntity = await generator.tests.createTest({});
    const issueId = `PROJ-${testEntity.id.slice(0, 8)}-new`;
    await generator.issues.report({
      testId: testEntity.id,
      issueId,
      name: "Old",
      url: issueUrl,
      status: "unknown",
      updatedTimestamp: new Date("2024-01-01T00:00:00.000Z"),
      description: "keep me",
      severity: "normal",
    });

    const replaced = await client.reportTestIssue({
      body: {
        testId: testEntity.id,
        issueId,
        name: "New",
        url: "https://tracker.example/browse/NEW",
        status: "reproduced",
        updatedTimestamp: new Date("2024-02-01T00:00:00.000Z").toISOString(),
        closedTimestamp: new Date("2024-02-01T00:00:00.000Z").toISOString(),
        description: "",
        severity: "critical",
      },
    });
    expect(replaced.status).toEqual(200);
    if (replaced.status !== 200) {
      return;
    }
    expect(replaced.body.name).toEqual("New");
    expect(replaced.body.description).toEqual(null);
    expect(replaced.body.severity).toEqual("critical");
    expect(replaced.body.closedTimestamp).toEqual("2024-02-01T00:00:00.000Z");
    expect(replaced.body.status).toEqual("reproduced");
  });

  test("manual patch sets updatedTimestamp and a later report can overwrite it", async () => {
    const testEntity = await generator.tests.createTest({});
    const issueId = `PROJ-${testEntity.id.slice(0, 8)}-patch`;
    await generator.issues.report({
      testId: testEntity.id,
      issueId,
      name: "Needs a person",
      url: issueUrl,
      status: "unknown",
      updatedTimestamp: new Date("2020-01-01T00:00:00.000Z"),
      severity: null,
    });

    const patched = await client.patchIssue({
      path: { id: issueId },
      body: {
        name: "Edited title",
        url: "https://tracker.example/browse/edited",
        description: "Edited in Total Report",
        closedTimestamp: new Date("2024-03-01T00:00:00.000Z").toISOString(),
        severity: "trivial",
      },
    });
    expect(patched.status).toEqual(200);
    if (patched.status !== 200) {
      return;
    }
    expect(patched.body.name).toEqual("Edited title");
    expect(patched.body.url).toEqual("https://tracker.example/browse/edited");
    expect(patched.body.description).toEqual("Edited in Total Report");
    expect(patched.body.severity).toEqual("trivial");
    expect(patched.body.closedTimestamp).toEqual("2024-03-01T00:00:00.000Z");
    expect(
      new Date(patched.body.updatedTimestamp).getTime(),
    ).toBeGreaterThan(new Date("2020-01-01T00:00:00.000Z").getTime());

    const cleared = await client.patchIssue({
      path: { id: issueId },
      body: { description: "" },
    });
    expect(cleared.status).toEqual(200);
    if (cleared.status !== 200) {
      return;
    }
    expect(cleared.body.description).toEqual(null);
    expect(cleared.body.name).toEqual("Edited title");

    const report = await client.findTestIssues({
      query: { issueId, limit: 10, offset: 0 },
    });
    expect(report.status).toEqual(200);
    if (report.status !== 200) {
      return;
    }
    const rowId = report.body.items[0]!.id;
    const statusPatch = await client.patchTestIssue({
      path: { id: rowId },
      body: { status: "reproduced" },
    });
    expect(statusPatch.status).toEqual(200);
    if (statusPatch.status !== 200) {
      return;
    }
    expect(statusPatch.body.status).toEqual("reproduced");
    expect(statusPatch.body.name).toEqual("Edited title");

    const overwritten = await client.reportTestIssue({
      body: {
        testId: testEntity.id,
        issueId,
        name: "From the runner",
        url: issueUrl,
        status: "notReproduced",
        updatedTimestamp: new Date("2099-01-01T00:00:00.000Z").toISOString(),
        closedTimestamp: null,
        description: null,
        severity: "blocker",
      },
    });
    expect(overwritten.status).toEqual(200);
    if (overwritten.status !== 200) {
      return;
    }
    expect(overwritten.body.name).toEqual("From the runner");
    expect(overwritten.body.closedTimestamp).toEqual(null);
    expect(overwritten.body.severity).toEqual("blocker");
    expect(overwritten.body.status).toEqual("notReproduced");
  });

  test("counts reproduced-while-closed from the test start, and launch severity counts distinct issues", async () => {
    const earlyLaunch = await generator.launches.create();
    const lateLaunch = await generator.launches.create();
    const early = await generator.tests.createTest({
      launchId: earlyLaunch.id,
      startedTimestamp: new Date("2024-01-01T00:00:00.000Z"),
    });
    const late = await generator.tests.createTest({
      launchId: lateLaunch.id,
      startedTimestamp: new Date("2024-06-01T00:00:00.000Z"),
    });
    const issueId = `PROJ-${early.id.slice(0, 8)}-closed`;
    const closedAt = new Date("2024-03-01T00:00:00.000Z");

    await generator.issues.report({
      testId: early.id,
      issueId,
      name: "Closed later",
      url: issueUrl,
      status: "reproduced",
      updatedTimestamp: new Date("2024-01-02T00:00:00.000Z"),
      closedTimestamp: null,
      severity: "blocker",
    });
    await generator.issues.report({
      testId: late.id,
      issueId,
      name: "Closed later",
      url: issueUrl,
      status: "reproduced",
      updatedTimestamp: new Date("2024-06-02T00:00:00.000Z"),
      closedTimestamp: closedAt,
      severity: "blocker",
    });

    const listed = await client.findIssues({
      query: { id: issueId, limit: 10, offset: 0 },
    });
    expect(listed.status).toEqual(200);
    if (listed.status !== 200) {
      return;
    }
    expect(listed.body.items[0]?.reproducedCount).toEqual(2);
    expect(listed.body.items[0]?.reproducedWhileClosedCount).toEqual(1);

    const earlyCounts = await client.countIssuesBySeverity({
      query: { launchId: earlyLaunch.id },
    });
    expect(earlyCounts.status).toEqual(200);
    if (earlyCounts.status !== 200) {
      return;
    }
    expect(earlyCounts.body.items).toEqual([
      { severity: "blocker", count: 1, reproducedWhileClosedCount: 0 },
    ]);

    const lateCounts = await client.countIssuesBySeverity({
      query: { launchId: lateLaunch.id },
    });
    expect(lateCounts.status).toEqual(200);
    if (lateCounts.status !== 200) {
      return;
    }
    expect(lateCounts.body.items).toEqual([
      { severity: "blocker", count: 1, reproducedWhileClosedCount: 1 },
    ]);

    const detail = await client.readIssue({ path: { id: issueId } });
    expect(detail.status).toEqual(200);
    if (detail.status !== 200) {
      return;
    }
    expect(detail.body.description).toEqual(null);
    expect(detail.body.reproducedWhileClosedCount).toEqual(1);
  });

  test("filters the catalog and removes an issue when its last test is deleted", async () => {
    const launch = await generator.launches.create();
    const kept = await generator.tests.createTest({ launchId: launch.id });
    const dropped = await generator.tests.createTest({ launchId: launch.id });
    const sharedId = `PROJ-${kept.id.slice(0, 8)}-shared`;
    const onlyId = `PROJ-${dropped.id.slice(0, 8)}-only`;

    await generator.issues.report({
      testId: kept.id,
      issueId: sharedId,
      name: "Shared checkout",
      url: issueUrl,
      status: "reproduced",
      updatedTimestamp: new Date("2024-04-01T00:00:00.000Z"),
      severity: "minor",
    });
    await generator.issues.report({
      testId: dropped.id,
      issueId: sharedId,
      name: "Shared checkout",
      url: issueUrl,
      status: "notReproduced",
      updatedTimestamp: new Date("2024-04-02T00:00:00.000Z"),
      severity: "minor",
    });
    await generator.issues.report({
      testId: dropped.id,
      issueId: onlyId,
      name: "Only on the dropped test",
      url: issueUrl,
      status: "reproduced",
      updatedTimestamp: new Date("2024-04-03T00:00:00.000Z"),
      severity: "critical",
    });

    const byName = await client.findIssues({
      query: { "name~cnt": "Shared checkout", limit: 10, offset: 0 },
    });
    expect(byName.status).toEqual(200);
    if (byName.status !== 200) {
      return;
    }
    expect(byName.body.items.map((item) => item.id)).toEqual([sharedId]);

    const openOnly = await client.findIssues({
      query: { id: sharedId, closed: false, limit: 10, offset: 0 },
    });
    expect(openOnly.status).toEqual(200);
    if (openOnly.status !== 200) {
      return;
    }
    expect(openOnly.body.items).toHaveLength(1);

    const inLaunch = await client.findIssues({
      query: { launchId: launch.id, severity: "critical", limit: 10, offset: 0 },
    });
    expect(inLaunch.status).toEqual(200);
    if (inLaunch.status !== 200) {
      return;
    }
    expect(inLaunch.body.items.map((item) => item.id)).toEqual([onlyId]);

    const removed = await client.deleteTest({ path: { id: dropped.id } });
    expect(removed.status).toEqual(204);

    const sharedLeft = await client.readIssue({ path: { id: sharedId } });
    expect(sharedLeft.status).toEqual(200);
    if (sharedLeft.status !== 200) {
      return;
    }
    expect(sharedLeft.body.reproducedCount).toEqual(1);
    expect(sharedLeft.body.notReproducedCount).toEqual(0);

    const orphan = await client.readIssue({ path: { id: onlyId } });
    expect(orphan.status).toEqual(404);
  });

  test("returns 404 when the test does not exist", async () => {
    const missing = await client.reportTestIssue({
      body: {
        testId: "018f0000-0000-7000-8000-000000000099",
        issueId: "PROJ-missing",
        name: "Missing",
        url: issueUrl,
        status: "unknown",
        updatedTimestamp: new Date("2024-01-01T00:00:00.000Z").toISOString(),
        closedTimestamp: null,
        description: null,
        severity: null,
      },
    });
    expect(missing.status).toEqual(404);
  });

  test("findTests returns only tests that reported the issue", async () => {
    const launch = await generator.launches.create();
    const matched = await generator.tests.create({ launchId: launch.id });
    const other = await generator.tests.create({ launchId: launch.id });
    const issueId = `PROJ-${matched.id.slice(0, 8)}-find`;
    await generator.issues.report({
      testId: matched.id,
      issueId,
      name: "Checkout fails",
      url: issueUrl,
      status: "unknown",
      updatedTimestamp: new Date("2024-06-02T00:00:00.000Z"),
    });

    const response = await client.findTests({
      query: { issueId, limit: 10, offset: 0 },
    });
    expect(response.status).toEqual(200);
    if (response.status !== 200) {
      return;
    }
    expect(response.body.items.map((item) => item.id)).toEqual([matched.id]);
    expect(response.body.pagination.total).toEqual(1);
    expect(response.body.items.some((item) => item.id === other.id)).toEqual(
      false,
    );
  });
});
