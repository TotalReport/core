import { CoreEntititesGenerator } from "@total-report/core-entities-generator/core-entities";
import { newUuidV7 } from "@total-report/core-entities-generator/utils";
import { DEFAULT_TEST_STATUSES } from "@total-report/core-schema/constants";
import { expect } from "earl";
import { before, describe, test } from "mocha";
import { loginVerifiedTestUser } from "../../tools/auth.js";
import type { VerifiedTestUserSession } from "../../tools/auth.js";

let client: VerifiedTestUserSession["client"];
let generator: CoreEntititesGenerator;

before(async () => {
  ({ client, generator } = await loginVerifiedTestUser());
});

describe("code languages", () => {
  test("seeds built-in notations and accepts a user-added language", async () => {
    const listed = await client.findCodeLanguages();
    expect(listed.status).toEqual(200);
    if (listed.status !== 200) {
      return;
    }
    const java = listed.body.items.find((item) => item.id === "java");
    expect(java?.builtin).toEqual(true);
    expect(java?.label).toEqual("Java");
    expect(java?.separators).toEqual(["#", "$", "/", "."]);
    expect(java?.methodRule).toEqual("last");

    const languageId = `kt${Date.now()}`;
    const missing = await client.createTest({
      body: {
        id: newUuidV7(),
        launchId: (await generator.launches.create()).id,
        entityType: "test",
        title: "Before the language exists",
        startedTimestamp: new Date(),
        codeLanguage: languageId,
        codePath: "com.example.CartTest.addsItem",
      },
    });
    expect(missing.status).toEqual(400);

    const created = await client.createCodeLanguage({
      body: {
        id: languageId,
        label: "Groovy",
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
    });
    expect(created.status).toEqual(201);
    if (created.status !== 201) {
      return;
    }
    expect(created.body.builtin).toEqual(false);
    expect(created.body.fallbackSeparators).toEqual([]);
    expect(created.body.pathSeparator).toEqual("/");

    const launch = await generator.launches.create();
    const kotlinTest = await generator.tests.createTest({
      launchId: launch.id,
      title: "Adds item",
      statusId: DEFAULT_TEST_STATUSES.PASSED.id,
      finishedTimestamp: new Date(),
      codeLanguage: languageId,
      codePath: "com.example.CartTest.addsItem",
    });
    expect(kotlinTest.codeLanguage).toEqual(languageId);
    expect(kotlinTest.codePath).toEqual("com.example.CartTest.addsItem");

    const atClass = await client.findCodeTree({
      query: {
        launchId: launch.id,
        codeLanguage: languageId,
        codePathPrefix: "com.example.CartTest",
      },
    });
    expect(atClass.status).toEqual(200);
    if (atClass.status !== 200) {
      return;
    }
    expect(atClass.body.nodes.map((node) => node.name)).toEqual(["addsItem"]);

    const stillUsed = await client.deleteCodeLanguage({
      params: { id: languageId },
    });
    expect(stillUsed.status).toEqual(400);

    const builtin = await client.deleteCodeLanguage({ params: { id: "java" } });
    expect(builtin.status).toEqual(400);

    const patched = await client.patchCodeLanguage({
      params: { id: languageId },
      body: { label: "Kotlin JVM" },
    });
    expect(patched.status).toEqual(200);
    if (patched.status !== 200) {
      return;
    }
    expect(patched.body.label).toEqual("Kotlin JVM");
    expect(patched.body.builtin).toEqual(false);

    await client.deleteTest({ params: { id: kotlinTest.id } });
    const removed = await client.deleteCodeLanguage({
      params: { id: languageId },
    });
    expect(removed.status).toEqual(204);
  });
});
