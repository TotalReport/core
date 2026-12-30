import type { SavedFilterWrite } from "@total-report/core-contract/client/types";
import { CoreEntititesGenerator } from "@total-report/core-entities-generator/core-entities";
import { newUuidV7 } from "@total-report/core-entities-generator/utils";
import { DEFAULT_TEST_STATUSES } from "@total-report/core-schema/constants";
import { expect } from "earl";
import { after, before, describe, test } from "mocha";
import { loginVerifiedTestUser } from "../../tools/auth.js";
import type { VerifiedTestUserSession } from "../../tools/auth.js";
import { publicClient } from "../../tools/client.js";
import "../../tools/earl-extensions.js";

describe("saved filters", () => {
  let session: VerifiedTestUserSession;
  let client: VerifiedTestUserSession["client"];
  let generator: CoreEntititesGenerator;
  const created: string[] = [];

  before(async () => {
    session = await loginVerifiedTestUser();
    ({ client, generator } = session);
  });

  after(async () => {
    for (const id of created) {
      await client.deleteSavedFilter({ params: { id } });
    }
  });

  const create = async (body: SavedFilterWrite) => {
    const response = await client.createSavedFilter({ body });
    if (response.status !== 201) {
      throw new Error(
        `Expected 201, got ${response.status}: ${JSON.stringify(response.body)}`,
      );
    }
    created.push(response.body.id);
    return response.body;
  };

  const findIds = async (query: {
    savedFilterId: string;
    statusIds?: string[];
    uniqueness?: "none" | "testCaseId" | "params" | "overall";
  }) => {
    const response = await client.findTests({
      query: { ...query, limit: 100, offset: 0 },
    });
    if (response.status !== 200) {
      throw new Error(
        `Expected 200, got ${response.status}: ${JSON.stringify(response.body)}`,
      );
    }
    return response.body.items.map((item) => item.id).sort();
  };

  test("requires authentication", async () => {
    const response = await publicClient.findSavedFilters({ query: {} });
    expect(response.status).toEqual(401);
  });

  test("stores a large list of test ids and ignores deleted tests", async () => {
    const launch = await generator.launches.create();
    const first = await generator.tests.createTest({
      launchId: launch.id,
      statusId: DEFAULT_TEST_STATUSES.PASSED.id,
    });
    const second = await generator.tests.createTest({
      launchId: launch.id,
      statusId: DEFAULT_TEST_STATUSES.FAILED.id,
    });
    await generator.tests.createTest({ launchId: launch.id });

    const ids = [
      first.id,
      second.id,
      ...Array.from({ length: 3000 }, () => newUuidV7()),
    ];
    const saved = await create({ name: "Selected tests", filter: { ids } });
    expect(saved.widgetId).toEqual(null);
    expect(saved.createdByUserId).toEqual(session.userId);
    expect(saved.filter.ids?.length).toEqual(3002);

    expect(await findIds({ savedFilterId: saved.id })).toEqual(
      [first.id, second.id].sort(),
    );
    expect(
      await findIds({
        savedFilterId: saved.id,
        statusIds: [DEFAULT_TEST_STATUSES.FAILED.id],
      }),
    ).toEqual([second.id]);

    const deleted = await client.deleteTest({ params: { id: first.id } });
    expect(deleted.status).toEqual(204);
    expect(await findIds({ savedFilterId: saved.id })).toEqual([second.id]);

    const list = await client.findSavedFilters({ query: { limit: 10 } });
    expect(list.status).toEqual(200);
    if (list.status === 200) {
      const item = list.body.items.find((entry) => entry.id === saved.id);
      expect(item?.name).toEqual("Selected tests");
      expect(item !== undefined && "filter" in item).toEqual(false);
    }

    const empty = await client.patchSavedFilter({
      params: { id: saved.id },
      body: { name: "Empty", filter: { ids: [] } },
    });
    expect(empty.status).toEqual(200);
    expect(await findIds({ savedFilterId: saved.id })).toEqual([]);

    const removed = await client.deleteSavedFilter({
      params: { id: saved.id },
    });
    expect(removed.status).toEqual(204);
    const missing = await client.findTests({
      query: { savedFilterId: saved.id },
    });
    expect(missing.status).toEqual(404);
  });

  test("applies live criteria and saved uniqueness", async () => {
    const marker = newUuidV7();
    const launch = await generator.launches.create({
      attributes: [{ key: "env", value: "ci" }],
    });
    const testCaseId = newUuidV7();
    const parametersHash = newUuidV7();
    const first = await generator.tests.createTest({
      launchId: launch.id,
      testCaseId,
      parametersHash,
      attributes: [{ value: marker }],
      statusId: DEFAULT_TEST_STATUSES.PASSED.id,
      finishedTimestamp: new Date("2024-01-01T00:00:00Z").toISOString(),
    });
    const saved = await create({
      name: "Live attributes",
      filter: {
        attributes: [{ value: marker }],
        launchAttributes: [{ key: "env", value: "ci" }],
        uniqueness: "params",
      },
    });
    expect(await findIds({ savedFilterId: saved.id })).toEqual([first.id]);

    const second = await generator.tests.createTest({
      launchId: launch.id,
      testCaseId,
      parametersHash,
      attributes: [{ value: marker }],
      statusId: DEFAULT_TEST_STATUSES.PASSED.id,
      finishedTimestamp: new Date("2024-01-02T00:00:00Z").toISOString(),
    });
    expect(await findIds({ savedFilterId: saved.id })).toEqual([second.id]);
    expect(
      await findIds({ savedFilterId: saved.id, uniqueness: "none" }),
    ).toEqual([first.id, second.id].sort());
  });

  test("saved uniqueness=testCaseId ignores parameters", async () => {
    const marker = newUuidV7();
    const launch = await generator.launches.create();
    const testCaseId = newUuidV7();
    const first = await generator.tests.createTest({
      launchId: launch.id,
      testCaseId,
      parametersHash: newUuidV7(),
      attributes: [{ value: marker }],
      statusId: DEFAULT_TEST_STATUSES.PASSED.id,
      finishedTimestamp: new Date("2024-01-01T00:00:00Z").toISOString(),
    });
    const saved = await create({
      name: "Unique by test case",
      filter: {
        attributes: [{ value: marker }],
        uniqueness: "testCaseId",
      },
    });
    expect(await findIds({ savedFilterId: saved.id })).toEqual([first.id]);

    const second = await generator.tests.createTest({
      launchId: launch.id,
      testCaseId,
      parametersHash: newUuidV7(),
      attributes: [{ value: marker }],
      statusId: DEFAULT_TEST_STATUSES.PASSED.id,
      finishedTimestamp: new Date("2024-01-02T00:00:00Z").toISOString(),
    });
    expect(await findIds({ savedFilterId: saved.id })).toEqual([second.id]);
    expect(
      await findIds({ savedFilterId: saved.id, uniqueness: "params" }),
    ).toEqual([first.id, second.id].sort());
  });

  test("rejects invalid criteria", async () => {
    const response = await client.createSavedFilter({
      body: { name: "Invalid", filter: { ids: ["not-a-uuid"] } },
    });
    expect(response.status).toEqual(400);
  });

  test("rejects an ID that is not UUIDv7", async () => {
    const response = await client.createSavedFilter({
      body: {
        id: "550e8400-e29b-41d4-a716-446655440000",
        name: "Failed",
        filter: {},
      },
    });
    expect(response.status).toEqual(400);
  });

  test("generates a UUIDv7 ID when the client omits it", async () => {
    const saved = await create({ name: "Generated", filter: {} });
    expect(saved.id[14]).toEqual("7");
  });

  test("status-transitions creates saved filters and replaces them on recalculation", async () => {
    const launch = await generator.launches.create();
    const testCaseId = newUuidV7();
    const parametersHash = newUuidV7();
    const from = await generator.tests.createTest({
      launchId: launch.id,
      testCaseId,
      parametersHash,
      statusId: DEFAULT_TEST_STATUSES.PASSED.id,
      attributes: [{ key: "saved", value: launch.id }, { value: "source" }],
    });
    const to = await generator.tests.createTest({
      launchId: launch.id,
      testCaseId,
      parametersHash,
      statusId: DEFAULT_TEST_STATUSES.FAILED.id,
      attributes: [{ key: "saved", value: launch.id }, { value: "target" }],
    });

    const filters = [
      {
        name: "From",
        attributes: [{ key: "saved", value: launch.id }, { value: "source" }],
        uniqueness: "params",
      },
      {
        name: "To",
        attributes: [{ key: "saved", value: launch.id }, { value: "target" }],
        uniqueness: "params",
      },
    ];
    const dashboard = await generator.dashboards.create();
    try {
      const widget = await generator.dashboards.createWidget(dashboard.id, {
        typeId: "status-transitions",
        config: { filters },
      });
      const settle = () =>
        generator.dashboards.waitUntilWidgetSettled({
          dashboardId: dashboard.id,
          widgetId: widget.id,
        });
      const first = await settle();
      expect(first.calculationStatus).toEqual("ready");

      type Data = {
        transitions: Array<{
          kind: string;
          count: number;
          savedFilterId: string;
        }>;
      };
      const transitions = (first.data as Data).transitions;
      expect(transitions.length).toEqual(1);
      expect(transitions[0]?.kind).toEqual("changed");
      expect(
        await findIds({ savedFilterId: transitions[0]!.savedFilterId }),
      ).toEqual([to.id]);

      for (const transition of transitions) {
        const saved = await client.readSavedFilter({
          params: { id: transition.savedFilterId },
        });
        expect(saved.status).toEqual(200);
        if (saved.status !== 200) {
          throw new Error("Expected saved filter");
        }
        expect(saved.body.widgetId).toEqual(widget.id);
        const creator = await client.readUser({
          params: { id: saved.body.createdByUserId },
        });
        expect(creator.status).toEqual(200);
        if (creator.status === 200) {
          expect(creator.body.type).toEqual("plugin");
        }
        const found = await findIds({
          savedFilterId: transition.savedFilterId,
        });
        expect(found.length).toEqual(transition.count);
        expect(found.every((id) => id === from.id || id === to.id)).toEqual(
          true,
        );
      }

      const recalculated = await client.recalculateDashboardWidget({
        params: { dashboardId: dashboard.id, widgetId: widget.id },
      });
      expect(recalculated.status).toEqual(202);
      const second = await settle();
      expect(second.calculationStatus).toEqual("ready");
      const next = (second.data as Data).transitions;

      for (const transition of transitions) {
        const old = await client.readSavedFilter({
          params: { id: transition.savedFilterId },
        });
        expect(old.status).toEqual(404);
      }
      const listed = await client.findSavedFilters({
        query: { widgetId: widget.id },
      });
      expect(listed.status).toEqual(200);
      if (listed.status === 200) {
        expect(listed.body.items.map((item) => item.id).sort()).toEqual(
          next.map((item) => item.savedFilterId).sort(),
        );
      }

      // A failed recalculation keeps the previously displayed data and filters.
      const patched = await client.patchDashboardWidget({
        params: { dashboardId: dashboard.id, widgetId: widget.id },
        body: {
          config: {
            filters: [filters[0], { ...filters[1], uniqueness: "overall" }],
          },
        },
      });
      expect(patched.status).toEqual(200);
      const failed = await settle();
      expect(failed.calculationStatus).toEqual("failed");
      for (const transition of next) {
        const kept = await client.readSavedFilter({
          params: { id: transition.savedFilterId },
        });
        expect(kept.status).toEqual(200);
      }

      const removed = await client.deleteDashboardWidget({
        params: { dashboardId: dashboard.id, widgetId: widget.id },
      });
      expect(removed.status).toEqual(204);
      for (const transition of next) {
        const gone = await client.readSavedFilter({
          params: { id: transition.savedFilterId },
        });
        expect(gone.status).toEqual(404);
      }
    } finally {
      await client.deleteDashboard({ params: { id: dashboard.id } });
    }
  });
});
