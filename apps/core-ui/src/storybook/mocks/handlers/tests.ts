import { BUILTIN_CODE_LANGUAGES } from "@total-report/core-contract/code-path";
import { FIXTURE_IDS } from "@/storybook/fixtures/ids.js";
import { statusHandlers } from "@/storybook/fixtures/statuses.js";
import {
  emptyTestArtifacts,
  emptyTests,
  sampleTestArtifacts,
  sampleTestDetail,
  sampleTestSteps,
  sampleTests,
} from "@/storybook/fixtures/tests.js";
import { apiMock } from "@/storybook/mocks/api-mock.js";

export function testsListSuccessHandlers() {
  return [
    apiMock.findTestEntities(
      { limit: 10, offset: 0, "title~cnt": undefined },
      sampleTests,
    ),
  ];
}

export function testsListEmptyHandlers() {
  return [
    apiMock.findTestEntities(
      { limit: 10, offset: 0, "title~cnt": undefined },
      emptyTests,
    ),
  ];
}

export function testsListLoadingHandlers() {
  return [
    apiMock.findTestEntitiesInfinite({
      limit: 10,
      offset: 0,
      "title~cnt": undefined,
    }),
  ];
}

export function testsListErrorHandlers() {
  return [
    apiMock.findTestEntitiesCustom(
      { limit: 10, offset: 0, "title~cnt": undefined },
      500,
      { error: "Internal server error" },
    ),
  ];
}

export function testDetailSuccessHandlers() {
  return [
    ...statusHandlers("PASSED"),
    apiMock.findCodeLanguages({
      items: BUILTIN_CODE_LANGUAGES.map((language) => ({
        ...language,
        builtin: true,
        createdTimestamp: "2026-01-01T00:00:00.000Z",
      })),
    }),
    apiMock.readTest(FIXTURE_IDS.testDetail, sampleTestDetail),
    apiMock.findTestSteps(FIXTURE_IDS.testDetail, sampleTestSteps),
    apiMock.findTestArtifacts(FIXTURE_IDS.testDetail, sampleTestArtifacts),
  ];
}

export function testDetailLoadingHandlers() {
  return [apiMock.readTestInfinite(FIXTURE_IDS.testDetail)];
}

export function testDetailErrorHandlers() {
  return [
    apiMock.readTestCustom(FIXTURE_IDS.testDetail, 500, {
      error: "Internal server error",
    }),
  ];
}

export function testStepsSuccessHandlers() {
  return [apiMock.findTestSteps(FIXTURE_IDS.testDetail, sampleTestSteps)];
}

export function testStepsLoadingHandlers() {
  return [apiMock.findTestStepsInfinite(FIXTURE_IDS.testDetail)];
}

export function testStepsErrorHandlers() {
  return [
    apiMock.findTestStepsCustom(FIXTURE_IDS.testDetail, 500, {
      error: "Internal server error",
    }),
  ];
}
