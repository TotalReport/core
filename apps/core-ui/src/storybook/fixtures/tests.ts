import type {
  FindTestArtifactsResponse,
  FindTestStepsResponse,
  FindTestsResponse,
  ReadTestResponse,
} from '@total-report/core-contract/client';
import { DEFAULT_TEST_STATUSES } from '@total-report/core-schema/constants';
import { FIXTURE_IDS } from './ids.js';

const now = () => new Date().toISOString();

const sharedHashes = {
  correlationId: FIXTURE_IDS.correlation,
  argumentsHash: FIXTURE_IDS.argumentsHash,
  externalArgumentsHash: FIXTURE_IDS.externalArgumentsHash,
};

export const sampleTests: FindTestsResponse = {
  pagination: { total: 3, limit: 10, offset: 0 },
  items: [
    {
      launchId: FIXTURE_IDS.launchA,
      id: FIXTURE_IDS.testA,
      title: 'Test A',
      entityType: 'test',
      startedTimestamp: now(),
      ...sharedHashes,
      attributes: [],
      businessPath: '',
      codeLanguage: '',
      codePath: '',
    },
    {
      launchId: FIXTURE_IDS.launchA,
      id: FIXTURE_IDS.testB,
      title: 'Test B',
      entityType: 'beforeTest',
      startedTimestamp: now(),
      ...sharedHashes,
      attributes: [],
      businessPath: '',
      codeLanguage: '',
      codePath: '',
    },
    {
      launchId: FIXTURE_IDS.launchA,
      id: FIXTURE_IDS.testC,
      title: 'Test C',
      entityType: 'afterTest',
      startedTimestamp: now(),
      ...sharedHashes,
      attributes: [],
      businessPath: '',
      codeLanguage: '',
      codePath: '',
    },
  ],
};

export const emptyTests: FindTestsResponse = {
  pagination: { total: 0, limit: 10, offset: 0 },
  items: [],
};

export const sampleTestDetail: ReadTestResponse = {
  id: FIXTURE_IDS.testDetail,
  entityType: 'test',
  title: 'Example test',
  statusId: DEFAULT_TEST_STATUSES.PASSED.id,
  startedTimestamp: new Date(Date.now() - 1000 * 60 * 55).toISOString(),
  finishedTimestamp: new Date(Date.now() - 1000 * 60 * 50).toISOString(),
  correlationId: '1a5b1bb0-6e35-43f4-8328-cd4188552949',
  argumentsHash: '83d4ecc7-44f3-49bb-89df-875b1e5193c2',
  launchId: FIXTURE_IDS.launchA,
  externalArgumentsHash: '3b839ba7-f454-483c-ad98-7ac1570cbdaa',
  arguments: [{ name: 'arg1', type: 'string', value: 'value1' }],
  externalArguments: [
    { name: 'version', type: 'string', value: '3.2.0-SNAPSHOT' },
  ],
  attributes: [{ key: 'owner', value: 'qa' }, { value: 'smoke' }],
  businessPath: 'Checkout/Cart',
  codeLanguage: 'java',
  codePath: 'com.example.checkout.CartTest.addsItem',
};

export const sampleTestArtifacts: FindTestArtifactsResponse = {
  pagination: { total: 2, limit: 50, offset: 0 },
  items: [
    {
      id: FIXTURE_IDS.artifact1,
      testId: FIXTURE_IDS.testDetail,
      launchId: FIXTURE_IDS.launchA,
      correlationId: '1a5b1bb0-6e35-43f4-8328-cd4188552949',
      testStartedTimestamp: new Date(Date.now() - 1000 * 60 * 55).toISOString(),
      typeId: 'tinybench',
      name: 'Parse',
      payload: { hz: 1000, mean: 0.001, rme: 1.2 },
      attributes: [{ key: 'bench', value: 'parse' }],
      createdTimestamp: now(),
    },
    {
      id: FIXTURE_IDS.artifact2,
      testId: FIXTURE_IDS.testDetail,
      launchId: FIXTURE_IDS.launchA,
      correlationId: '1a5b1bb0-6e35-43f4-8328-cd4188552949',
      testStartedTimestamp: new Date(Date.now() - 1000 * 60 * 55).toISOString(),
      typeId: 'tinybench',
      name: 'Startup',
      payload: { hz: 50, mean: 0.02, rme: 3.4 },
      attributes: [{ key: 'bench', value: 'startup' }],
      createdTimestamp: now(),
    },
  ],
};

export const emptyTestArtifacts: FindTestArtifactsResponse = {
  pagination: { total: 0, limit: 50, offset: 0 },
  items: [],
};

export const sampleTestSteps: FindTestStepsResponse = [
  {
    id: FIXTURE_IDS.step1,
    testId: FIXTURE_IDS.testDetail,
    title: 'Step 1',
    isSuccessful: true,
    thread: 'main',
    process: '1',
    startedTimestamp: now(),
    finishedTimestamp: now(),
    errorMessage: undefined,
  },
  {
    id: FIXTURE_IDS.step2,
    testId: FIXTURE_IDS.testDetail,
    title: 'Step 2',
    isSuccessful: false,
    thread: 'worker-1',
    process: '2',
    startedTimestamp: now(),
    finishedTimestamp: now(),
    errorMessage: 'Something went wrong',
  },
];
