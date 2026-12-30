import type { TestEntityType } from '@total-report/core-contract/client';
export type TestsUrlParams = {
  page: number;
  pageSize: number;
  'name~cnt': string | undefined;
  attr: string | undefined;
  launchAttr: string | undefined;
  launchId: string | undefined;
  issueId?: string;
  savedFilterId?: string;
  testCaseId: string | undefined;
  parametersHash: string | undefined;
  externalParametersHash: string | undefined;
  entityTypes: string | undefined; // comma-separated list in URL
  statusIds: string | undefined; // comma-separated list in URL
  testId: string | undefined;
};

export default TestsUrlParams;

export type TestsUrlFilters = Omit<
  TestsUrlParams,
  | 'page'
  | 'pageSize'
  | 'testId'
  | 'entityTypes'
  | 'statusIds'
  | 'attr'
  | 'launchAttr'
  | 'testCaseId'
  | 'parametersHash'
  | 'externalParametersHash'
> & {
  entityTypes?: TestEntityType[] | undefined;
  statusIds?: string[] | undefined;
  attr?: string[];
  launchAttr?: string[];
  testCaseId?: string | undefined;
  parametersHash?: string | undefined;
  externalParametersHash?: string | undefined;
};
