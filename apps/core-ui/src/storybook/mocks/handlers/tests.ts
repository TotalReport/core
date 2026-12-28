import { BUILTIN_CODE_LANGUAGES } from '@total-report/core-contract/code-path';
import { FIXTURE_IDS } from '@/storybook/fixtures/ids.js';
import { statusHandlers } from '@/storybook/fixtures/statuses.js';
import {
  emptyTestArtifacts,
  emptyTests,
  sampleTestArtifacts,
  sampleTestDetail,
  sampleTestSteps,
  sampleTests,
} from '@/storybook/fixtures/tests.js';
import { sampleAudit } from '@/storybook/fixtures/users.js';
import { apiMock } from '@/storybook/mocks/api-mock.js';

export function testsListSuccessHandlers() {
  return [
    apiMock.findTestEntities(
      { limit: 10, offset: 0, 'name~cnt': undefined },
      sampleTests,
    ),
  ];
}

export function testsListEmptyHandlers() {
  return [
    apiMock.findTestEntities(
      { limit: 10, offset: 0, 'name~cnt': undefined },
      emptyTests,
    ),
  ];
}

export function testsListLoadingHandlers() {
  return [
    apiMock.findTestEntitiesInfinite({
      limit: 10,
      offset: 0,
      'name~cnt': undefined,
    }),
  ];
}

export function testsListErrorHandlers() {
  return [
    apiMock.findTestEntitiesCustom(
      { limit: 10, offset: 0, 'name~cnt': undefined },
      500,
      { error: 'Internal server error' },
    ),
  ];
}

export function testDetailSuccessHandlers() {
  return [
    ...statusHandlers('PASSED'),
    apiMock.findCodeLanguages({
      items: BUILTIN_CODE_LANGUAGES.map(language => ({
        ...language,
        builtin: true,
        createdTimestamp: '2026-01-01T00:00:00.000Z',
        createdByUserId: null,
        updatedTimestamp: '2026-01-01T00:00:00.000Z',
        updatedByUserId: null,
      })),
    }),
    apiMock.readTest(FIXTURE_IDS.testDetail, sampleTestDetail),
    apiMock.findTestSteps(FIXTURE_IDS.testDetail, sampleTestSteps),
    apiMock.findTestArtifacts(FIXTURE_IDS.testDetail, sampleTestArtifacts),
    apiMock.findTestIssues(FIXTURE_IDS.testDetail, {
      pagination: { total: 0, limit: 100, offset: 0 },
      items: [],
    }),
    apiMock.findTestErrors(FIXTURE_IDS.testDetail, []),
  ];
}

export function testDetailLoadingHandlers() {
  return [apiMock.readTestInfinite(FIXTURE_IDS.testDetail)];
}

export function testDetailErrorHandlers() {
  return [
    apiMock.readTestCustom(FIXTURE_IDS.testDetail, 500, {
      error: 'Internal server error',
    }),
  ];
}

export function testStepsSuccessHandlers() {
  return [
    apiMock.findTestSteps(FIXTURE_IDS.testDetail, sampleTestSteps),
    apiMock.findTestErrors(FIXTURE_IDS.testDetail, [
      {
        id: '018f0000-0000-7000-8000-000000000067',
        testId: FIXTURE_IDS.testDetail,
        stepId: FIXTURE_IDS.step2,
        name: 'Assertion',
        message: 'Something went wrong',
        ...sampleAudit,
      },
    ]),
  ];
}

export function testStepsLoadingHandlers() {
  return [
    apiMock.findTestStepsInfinite(FIXTURE_IDS.testDetail),
    apiMock.findTestErrorsInfinite(FIXTURE_IDS.testDetail),
  ];
}

export function testStepsErrorHandlers() {
  return [
    apiMock.findTestStepsCustom(FIXTURE_IDS.testDetail, 500, {
      error: 'Internal server error',
    }),
    apiMock.findTestErrors(FIXTURE_IDS.testDetail, []),
  ];
}
