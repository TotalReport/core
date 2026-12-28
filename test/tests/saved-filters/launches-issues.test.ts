import type { SavedFilterWrite } from "@total-report/core-contract/client/types";
import { newUuidV7 } from "@total-report/core-entities-generator/utils";
import { expect } from "earl";
import { after, before, describe, test } from "mocha";
import { loginVerifiedTestUser } from "../../tools/auth.js";
import type { VerifiedTestUserSession } from "../../tools/auth.js";
import "../../tools/earl-extensions.js";

describe("saved filters for launches and issues", () => {
  let session: VerifiedTestUserSession;
  const created: string[] = [];

  before(async () => {
    session = await loginVerifiedTestUser();
  });

  after(async () => {
    for (const id of created) {
      await session.client.deleteSavedFilter({ params: { id } });
    }
  });

  const create = async (body: SavedFilterWrite) => {
    const response = await session.client.createSavedFilter({ body });
    if (response.status !== 201) {
      throw new Error(
        `Expected 201, got ${response.status}: ${JSON.stringify(response.body)}`,
      );
    }
    const saved = response.body as { id: string; type: string };
    created.push(saved.id);
    return saved;
  };

  const find = async (
    type: "launches" | "issues",
    query: Record<string, unknown>,
  ): Promise<string[]> => {
    const response =
      type === "launches"
        ? await session.client.findLaunches({ query: { limit: 100, ...query } })
        : await session.client.findIssues({ query: { limit: 100, ...query } });
    if (response.status !== 200) {
      throw new Error(
        `Expected 200, got ${response.status}: ${JSON.stringify(response.body)}`,
      );
    }
    return (response.body as { items: { id: string }[] }).items
      .map((item) => item.id)
      .sort();
  };

  test("filters launches by stored ids and live criteria", async () => {
    const marker = newUuidV7();
    const first = await session.generator.launches.create({
      name: `${marker} first`,
      attributes: [{ value: marker }],
    });
    const second = await session.generator.launches.create({
      name: `${marker} second`,
      attributes: [{ value: marker }],
    });
    const other = await session.generator.launches.create({
      name: `${marker} other`,
    });

    const fixed = await create({
      name: "Selected launches",
      type: "launches",
      filter: {
        ids: [
          first.id,
          second.id,
          ...Array.from({ length: 3000 }, () => newUuidV7()),
        ],
      },
    });
    expect(fixed.type).toEqual("launches");
    expect(await find("launches", { savedFilterId: fixed.id })).toEqual(
      [first.id, second.id].sort(),
    );
    expect(
      await find("launches", {
        savedFilterId: fixed.id,
        "name~cnt": "second",
      }),
    ).toEqual([second.id]);

    const live = await create({
      name: "Live launches",
      type: "launches",
      filter: { "name~cnt": marker, attributes: [{ value: marker }] },
    });
    const third = await session.generator.launches.create({
      name: `${marker} third`,
      attributes: [{ value: marker }],
    });
    expect(await find("launches", { savedFilterId: live.id })).toEqual(
      [first.id, second.id, third.id].sort(),
    );

    const deleted = await session.client.deleteLaunch({
      params: { id: first.id },
    });
    expect(deleted.status).toEqual(204);
    expect(await find("launches", { savedFilterId: fixed.id })).toEqual([
      second.id,
    ]);

    const empty = await create({
      name: "Empty launches",
      type: "launches",
      filter: { ids: [] },
    });
    expect(await find("launches", { savedFilterId: empty.id })).toEqual([]);

    const listed = await session.client.findSavedFilters({
      query: { type: "launches", limit: 100 },
    });
    expect(listed.status).toEqual(200);
    const items = (listed.body as { items: { id: string; type: string }[] })
      .items;
    expect(items.some((item) => item.id === fixed.id)).toEqual(true);
    expect(items.every((item) => item.type === "launches")).toEqual(true);

    expect(
      (
        await session.client.findTests({
          query: { savedFilterId: fixed.id },
        })
      ).status,
    ).toEqual(400);
    expect(
      (
        await session.client.findIssues({
          query: { savedFilterId: fixed.id },
        })
      ).status,
    ).toEqual(400);

    const removed = await session.client.deleteSavedFilter({
      params: { id: fixed.id },
    });
    expect(removed.status).toEqual(204);
    expect(
      (
        await session.client.findLaunches({
          query: { savedFilterId: fixed.id },
        })
      ).status,
    ).toEqual(404);
    expect(await find("launches", { "name~cnt": `${marker} other` })).toEqual([
      other.id,
    ]);
  });

  test("filters issues by stored ids and live criteria", async () => {
    const marker = newUuidV7();
    const launch = await session.generator.launches.create();
    const testEntity = await session.generator.tests.createTest({
      launchId: launch.id,
    });
    const open = `OPEN-${marker}`;
    const closed = `CLOSED-${marker}`;
    const minor = `MINOR-${marker}`;
    for (const [issueId, severity] of [
      [open, "critical"],
      [closed, "critical"],
      [minor, "minor"],
    ] as const) {
      await session.generator.issues.report({
        testId: testEntity.id,
        issueId,
        name: `${marker} ${issueId}`,
        url: "https://tracker.example/issue",
        status: "reproduced",
        updatedTimestamp: new Date(),
        closedTimestamp: issueId === closed ? new Date() : null,
        severity,
      });
    }

    const fixed = await create({
      name: "Selected issues",
      type: "issues",
      filter: { ids: [open, closed, `MISSING-${marker}`] },
    });
    expect(fixed.type).toEqual("issues");
    expect(await find("issues", { savedFilterId: fixed.id })).toEqual(
      [open, closed].sort(),
    );
    expect(
      await find("issues", { savedFilterId: fixed.id, closed: true }),
    ).toEqual([closed]);

    const live = await create({
      name: "Open critical issues",
      type: "issues",
      filter: {
        "name~cnt": marker,
        closed: false,
        severity: "critical",
        launchId: launch.id,
      },
    });
    expect(await find("issues", { savedFilterId: live.id })).toEqual([open]);

    const patched = await session.client.patchIssue({
      params: { id: open },
      body: { closedTimestamp: new Date().toISOString() },
    });
    expect(patched.status).toEqual(200);
    expect(await find("issues", { savedFilterId: live.id })).toEqual([]);

    const empty = await session.client.patchSavedFilter({
      params: { id: fixed.id },
      body: { filter: { ids: [] } },
    });
    expect(empty.status).toEqual(200);
    expect(await find("issues", { savedFilterId: fixed.id })).toEqual([]);

    expect(
      (
        await session.client.findLaunches({
          query: { savedFilterId: fixed.id },
        })
      ).status,
    ).toEqual(400);
  });

  test("rejects criteria that do not match the saved filter type", async () => {
    const invalid = [
      { name: "Launch", type: "launches", filter: { uniqueness: "params" } },
      { name: "Issue", type: "issues", filter: { attributes: [] } },
      { name: "Test", type: "tests", filter: { closed: true } },
      { name: "Default", filter: { severity: "minor" } },
      { name: "Unknown", type: "users", filter: {} },
    ];
    for (const body of invalid) {
      const response = await session.client.createSavedFilter({ body });
      expect(response.status).toEqual(400);
    }

    const saved = await create({
      name: "Launches",
      type: "launches",
      filter: {},
    });
    const patched = await session.client.patchSavedFilter({
      params: { id: saved.id },
      body: { filter: { closed: false } },
    });
    expect(patched.status).toEqual(400);
    const read = await session.client.readSavedFilter({
      params: { id: saved.id },
    });
    expect((read.body as { filter: unknown }).filter).toEqual({});
  });
});
