import { CoreEntititesGenerator } from "@total-report/core-entities-generator/core-entities";
import { expect } from "earl";
import { describe, test } from "mocha";
import { loginVerifiedTestUser } from "../../tools/auth.js";
import type { VerifiedTestUserSession } from "../../tools/auth.js";
import "../../tools/earl-extensions.js";

describe("tests filtered by launch attributes", () => {
  let client: VerifiedTestUserSession["client"];
  let generator: CoreEntititesGenerator;

  before(async () => {
    ({ client, generator } = await loginVerifiedTestUser());
  });

  beforeEach(async () => {
    await generator.launches.deleteAll();
  });

  const createLaunches = async () => {
    const nightly = await generator.launches.create({
      attributes: [{ key: "env", value: "ci" }, { value: "nightly" }],
    });
    const ciOnly = await generator.launches.create({
      attributes: [{ key: "env", value: "ci" }],
    });
    const other = await generator.launches.create({
      attributes: [{ key: "env", value: "dev" }, { value: "nightly" }],
    });
    return { nightly, ciOnly, other };
  };

  test("findTests matches the launch attributes, AND-ed", async () => {
    const { nightly, ciOnly, other } = await createLaunches();
    const inNightly = await generator.tests.createTest({
      launchId: nightly.id,
    });
    const inCiOnly = await generator.tests.createTest({
      launchId: ciOnly.id,
    });
    await generator.tests.createTest({ launchId: other.id });

    const byPair = await client.findTests({
      query: { launchAttr: ["env=ci"], limit: 10, offset: 0 },
    });
    expect(byPair.status).toEqual(200);
    if (byPair.status !== 200) {
      throw new Error("Expected findTests to return 200");
    }
    expect(byPair.body.items.map((item) => item.id).sort()).toEqual(
      [inNightly.id, inCiOnly.id].sort(),
    );

    const byPairAndTag = await client.findTests({
      query: { launchAttr: ["env=ci", "nightly"], limit: 10, offset: 0 },
    });
    expect(byPairAndTag).toEqual({
      headers: expect.anything(),
      status: 200,
      body: {
        pagination: { total: 1, limit: 10, offset: 0 },
        items: [inNightly],
      },
    });
  });

  test("findTests ANDs launch attributes with test attributes", async () => {
    const { nightly } = await createLaunches();
    const smoke = await generator.tests.createTest({
      launchId: nightly.id,
      attributes: [{ value: "smoke" }],
    });
    await generator.tests.createTest({ launchId: nightly.id });

    const found = await client.findTests({
      query: {
        launchAttr: ["nightly"],
        attr: ["smoke"],
        limit: 10,
        offset: 0,
      },
    });
    expect(found).toEqual({
      headers: expect.anything(),
      status: 200,
      body: {
        pagination: { total: 1, limit: 10, offset: 0 },
        items: [smoke],
      },
    });
  });

  test("findBehaviors matches the launch attributes", async () => {
    const { nightly, other } = await createLaunches();
    await generator.tests.createTest({
      launchId: nightly.id,
      behavior: "Checkout",
    });
    await generator.tests.createTest({
      launchId: other.id,
      behavior: "Search",
    });

    const root = await client.findBehaviors({
      query: { launchAttr: ["env=ci", "nightly"] },
    });
    expect(root.status).toEqual(200);
    if (root.status !== 200) {
      return;
    }
    expect(root.body.nodes.map((node) => node.behavior)).toEqual(["Checkout"]);
  });

  test("findPackages matches the launch attributes", async () => {
    const { nightly, other } = await createLaunches();
    await generator.tests.createTest({
      launchId: nightly.id,
      language: "java",
      codeRef: "com.example.CartTest#addsItem",
    });
    await generator.tests.createTest({
      launchId: other.id,
      language: "python",
      codeRef: "tests/test_cart.py::test_adds_item",
    });

    const root = await client.findPackages({
      query: { launchAttr: ["env=ci", "nightly"] },
    });
    expect(root.status).toEqual(200);
    if (root.status !== 200) {
      return;
    }
    expect(root.body.nodes.map((node) => node.name)).toEqual(["java"]);
  });
});
