import { CoreEntititesGenerator } from "@total-report/core-entities-generator/core-entities";
import { DEFAULT_TEST_STATUSES } from "@total-report/core-schema/constants";
import { expect } from "earl";
import { describe, test } from "mocha";
import { loginVerifiedTestUser } from "../../tools/auth.js";
import type { VerifiedTestUserSession } from "../../tools/auth.js";

let client: VerifiedTestUserSession["client"];
let generator: CoreEntititesGenerator;

before(async () => {
  ({ client, generator } = await loginVerifiedTestUser());
});

describe("business tree", () => {
  test("returns root branches and empty-path leaves; expand loads next level", async () => {
    const launch = await generator.launches.create();

    const rootLeaf = await generator.tests.createTest({
      launchId: launch.id,
      title: "Root leaf test",
      statusId: DEFAULT_TEST_STATUSES.PASSED.id,
      finishedTimestamp: new Date(),
      businessPath: "",
      attributes: [{ value: "smoke" }, { key: "area", value: "cart" }],
    });

    await generator.tests.createTest({
      launchId: launch.id,
      title: "Adds item",
      statusId: DEFAULT_TEST_STATUSES.PASSED.id,
      finishedTimestamp: new Date(),
      businessPath: "Checkout/Cart",
    });

    await generator.tests.createTest({
      launchId: launch.id,
      title: "Removes item",
      statusId: DEFAULT_TEST_STATUSES.FAILED.id,
      finishedTimestamp: new Date(),
      businessPath: "Checkout/Cart",
    });

    await generator.tests.createTest({
      launchId: launch.id,
      title: "Pays with card",
      statusId: DEFAULT_TEST_STATUSES.PASSED_WITH_WARNING.id,
      finishedTimestamp: new Date(),
      businessPath: "Checkout/Payment",
    });

    const otherLaunch = await generator.launches.create();
    await generator.tests.createTest({
      launchId: otherLaunch.id,
      title: "Should be filtered out",
      statusId: DEFAULT_TEST_STATUSES.PASSED.id,
      finishedTimestamp: new Date(),
      businessPath: "Other/Area",
    });

    const root = await client.findBusinessTree({
      query: { launchId: launch.id },
    });

    expect(root.status).toEqual(200);
    if (root.status !== 200) {
      return;
    }

    expect(root.body.businessPathPrefix).toEqual("");
    expect(root.body.nodes.map((n) => n.name)).toEqual([
      "Checkout",
      "Root leaf test",
    ]);

    const checkout = root.body.nodes.find(
      (n) => n.type === "branch" && n.name === "Checkout",
    );
    expect(checkout).toEqual({
      type: "branch",
      name: "Checkout",
      businessPath: "Checkout",
      hasChildren: true,
      statusCounts: {
        [DEFAULT_TEST_STATUSES.PASSED.id]: 1,
        [DEFAULT_TEST_STATUSES.FAILED.id]: 1,
        [DEFAULT_TEST_STATUSES.PASSED_WITH_WARNING.id]: 1,
      },
    });

    const rootLeafNode = root.body.nodes.find((n) => n.type === "test");
    expect(rootLeafNode).toEqual({
      type: "test",
      name: "Root leaf test",
      businessPath: "",
      testId: rootLeaf.id,
      launchId: launch.id,
      statusId: DEFAULT_TEST_STATUSES.PASSED.id,
      entityType: "test",
      startedTimestamp: rootLeaf.startedTimestamp,
      attributes: [
        { key: "area", value: "cart" },
        { value: "smoke" },
      ],
    });

    const underCheckout = await client.findBusinessTree({
      query: {
        launchId: launch.id,
        businessPathPrefix: "Checkout",
      },
    });

    expect(underCheckout.status).toEqual(200);
    if (underCheckout.status !== 200) {
      return;
    }

    expect(underCheckout.body.businessPathPrefix).toEqual("Checkout");
    expect(underCheckout.body.nodes.map((n) => n.name)).toEqual([
      "Cart",
      "Payment",
    ]);

    const underCart = await client.findBusinessTree({
      query: {
        launchId: launch.id,
        businessPathPrefix: "Checkout/Cart",
      },
    });

    expect(underCart.status).toEqual(200);
    if (underCart.status !== 200) {
      return;
    }

    expect(underCart.body.nodes.map((n) => n.name).sort()).toEqual([
      "Adds item",
      "Removes item",
    ]);
  });

  test("cross-launch cut merges shared prefixes without launchId", async () => {
    const launchA = await generator.launches.create();
    const launchB = await generator.launches.create();

    await generator.tests.createTest({
      launchId: launchA.id,
      title: "A cart",
      statusId: DEFAULT_TEST_STATUSES.PASSED.id,
      finishedTimestamp: new Date(),
      businessPath: "Shared/Cart",
      attributes: [{ key: "tree", value: "cross" }],
    });

    await generator.tests.createTest({
      launchId: launchB.id,
      title: "B payment",
      statusId: DEFAULT_TEST_STATUSES.FAILED.id,
      finishedTimestamp: new Date(),
      businessPath: "Shared/Payment",
      attributes: [{ key: "tree", value: "cross" }],
    });

    const root = await client.findBusinessTree({
      query: { attr: ["tree=cross"] },
    });

    expect(root.status).toEqual(200);
    if (root.status !== 200) {
      return;
    }

    const shared = root.body.nodes.find(
      (n) => n.type === "branch" && n.businessPath === "Shared",
    );
    expect(shared?.type).toEqual("branch");
    if (shared?.type !== "branch") {
      return;
    }
    expect(shared.statusCounts).toEqual({
      [DEFAULT_TEST_STATUSES.PASSED.id]: 1,
      [DEFAULT_TEST_STATUSES.FAILED.id]: 1,
    });
  });

  test("uniqueness params collapses same correlation+arguments across launches", async () => {
    const launchA = await generator.launches.create();
    const launchB = await generator.launches.create();
    const correlationId = "123e4567-e89b-12d3-a456-426614174010";
    const argumentsHash = "123e4567-e89b-12d3-a456-426614174011";
    const externalA = "123e4567-e89b-12d3-a456-426614174012";
    const externalB = "123e4567-e89b-12d3-a456-426614174013";

    const older = await generator.tests.createTest({
      launchId: launchA.id,
      title: "Same logical test",
      correlationId,
      argumentsHash,
      externalArgumentsHash: externalA,
      statusId: DEFAULT_TEST_STATUSES.FAILED.id,
      finishedTimestamp: new Date("2026-01-01T00:00:00.000Z"),
      businessPath: "",
      attributes: [{ key: "uniq", value: "params-case" }],
    });

    const newer = await generator.tests.createTest({
      launchId: launchB.id,
      title: "Same logical test",
      correlationId,
      argumentsHash,
      externalArgumentsHash: externalB,
      statusId: DEFAULT_TEST_STATUSES.PASSED.id,
      finishedTimestamp: new Date("2026-02-01T00:00:00.000Z"),
      businessPath: "",
      attributes: [{ key: "uniq", value: "params-case" }],
    });

    const byParams = await client.findBusinessTree({
      query: {
        attr: ["uniq=params-case"],
        uniqueness: "params",
      },
    });

    expect(byParams.status).toEqual(200);
    if (byParams.status !== 200) {
      return;
    }

    const paramLeaves = byParams.body.nodes.filter((n) => n.type === "test");
    expect(paramLeaves).toEqual([
      {
        type: "test",
        name: "Same logical test",
        businessPath: "",
        testId: newer.id,
        launchId: launchB.id,
        statusId: DEFAULT_TEST_STATUSES.PASSED.id,
        entityType: "test",
        startedTimestamp: newer.startedTimestamp,
        attributes: [{ key: "uniq", value: "params-case" }],
      },
    ]);

    const byOverall = await client.findBusinessTree({
      query: {
        attr: ["uniq=params-case"],
        uniqueness: "overall",
      },
    });

    expect(byOverall.status).toEqual(200);
    if (byOverall.status !== 200) {
      return;
    }

    const overallLeaves = byOverall.body.nodes
      .filter((n) => n.type === "test")
      .map((n) => (n.type === "test" ? n.testId : ""))
      .sort();
    expect(overallLeaves).toEqual([older.id, newer.id].sort());
  });

  test("PATCH businessPath moves the leaf", async () => {
    const launch = await generator.launches.create();
    const created = await generator.tests.createTest({
      launchId: launch.id,
      title: "Movable",
      statusId: DEFAULT_TEST_STATUSES.PASSED.id,
      finishedTimestamp: new Date(),
      businessPath: "Old/Place",
    });

    const patched = await client.patchTest({
      params: { id: created.id },
      body: { businessPath: "New/Place" },
    });

    expect(patched.status).toEqual(200);
    if (patched.status !== 200) {
      return;
    }
    expect(patched.body.businessPath).toEqual("New/Place");

    const underNew = await client.findBusinessTree({
      query: {
        launchId: launch.id,
        businessPathPrefix: "New/Place",
      },
    });

    expect(underNew.status).toEqual(200);
    if (underNew.status !== 200) {
      return;
    }
    expect(underNew.body.nodes.some((n) => n.type === "test" && n.testId === created.id)).toEqual(
      true,
    );
  });
});
