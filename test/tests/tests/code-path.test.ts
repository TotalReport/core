import { CoreEntititesGenerator } from "@total-report/core-entities-generator/core-entities";
import { newUuidV7 } from "@total-report/core-entities-generator/utils";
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

describe("code path", () => {
  test("stores native notation and browses the code tree by language", async () => {
    const launch = await generator.launches.create();

    const rootLeaf = await generator.tests.createTest({
      launchId: launch.id,
      name: "No code location",
      statusId: DEFAULT_TEST_STATUSES.PASSED.id,
      finishedTimestamp: new Date(),
    });

    const javaTest = await generator.tests.createTest({
      launchId: launch.id,
      name: "Adds item",
      statusId: DEFAULT_TEST_STATUSES.FAILED.id,
      finishedTimestamp: new Date(),
      language: "java",
      codeRef: "com.example.checkout.CartTest#addsItem",
      attributes: [
        { value: "regression" },
        { value: "api" },
        { key: "suite", value: "api" },
      ],
    });

    const pythonTest = await generator.tests.createTest({
      launchId: launch.id,
      name: "Adds item in python",
      statusId: DEFAULT_TEST_STATUSES.PASSED.id,
      finishedTimestamp: new Date(),
      language: "python",
      codeRef: "tests/test_checkout.py::TestCart::test_adds_item",
    });

    expect(javaTest.language).toEqual("java");
    expect(javaTest.codeRef).toEqual("com.example.checkout.CartTest#addsItem");
    expect(pythonTest.codeRef).toEqual(
      "tests/test_checkout.py::TestCart::test_adds_item",
    );

    const root = await client.findPackages({
      query: { launchId: launch.id },
    });
    expect(root.status).toEqual(200);
    if (root.status !== 200) {
      return;
    }

    expect(root.body.language).toEqual("");
    expect(root.body.codeRefPrefix).toEqual("");
    expect(root.body.nodes.map((node) => node.name)).toEqual([
      "java",
      "python",
      "No code location",
    ]);

    const javaBranch = root.body.nodes.find(
      (node) => node.type === "branch" && node.name === "java",
    );
    expect(javaBranch).toEqual({
      type: "branch",
      name: "java",
      language: "java",
      codeRef: "",
      hasChildren: true,
      statusCounts: {
        [DEFAULT_TEST_STATUSES.FAILED.id]: 1,
      },
    });

    const rootLeafNode = root.body.nodes.find((node) => node.type === "test");
    expect(rootLeafNode).toEqual({
      type: "test",
      name: "No code location",
      language: "",
      codeRef: "",
      testId: rootLeaf.id,
      launchId: launch.id,
      statusId: DEFAULT_TEST_STATUSES.PASSED.id,
      entityType: "test",
      startedTimestamp: rootLeaf.startedTimestamp,
      attributes: [],
    });

    const underJava = await client.findPackages({
      query: { launchId: launch.id, language: "java" },
    });
    expect(underJava.status).toEqual(200);
    if (underJava.status !== 200) {
      return;
    }
    expect(underJava.body.nodes.map((node) => node.name)).toEqual(["com"]);

    const atClass = await client.findPackages({
      query: {
        launchId: launch.id,
        language: "java",
        codeRefPrefix: "com.example.checkout.CartTest",
      },
    });
    expect(atClass.status).toEqual(200);
    if (atClass.status !== 200) {
      return;
    }
    expect(atClass.body.codeRefPrefix).toEqual(
      "com.example.checkout.CartTest",
    );
    expect(atClass.body.nodes).toEqual([
      {
        type: "test",
        name: "addsItem",
        language: "java",
        codeRef: "com.example.checkout.CartTest#addsItem",
        testId: javaTest.id,
        launchId: launch.id,
        statusId: DEFAULT_TEST_STATUSES.FAILED.id,
        entityType: "test",
        startedTimestamp: javaTest.startedTimestamp,
        attributes: [
          { value: "api" },
          { value: "regression" },
          { key: "suite", value: "api" },
        ],
      },
    ]);

    const cleared = await client.patchTest({
      params: { id: javaTest.id },
      body: { codeRef: "" },
    });
    expect(cleared.status).toEqual(200);
    if (cleared.status !== 200) {
      return;
    }
    expect(cleared.body.language).toEqual("");
    expect(cleared.body.codeRef).toEqual("");
  });

  test("rejects a code path without a language", async () => {
    const launch = await generator.launches.create();
    const response = await client.createTest({
      body: {
        id: newUuidV7(),
        launchId: launch.id,
        entityType: "test",
        name: "Missing language",
        startedTimestamp: new Date(),
        codeRef: "com.example.CartTest",
      },
    });

    expect(response.status).toEqual(400);
  });
});
