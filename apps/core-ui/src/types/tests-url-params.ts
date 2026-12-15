export type TestsUrlParams = {
  page: number;
  pageSize: number;
  'title~cnt': string | undefined;
  attr: string | undefined;
  launchId: string | undefined;
  correlationId: string | undefined;
  entityTypes: string | undefined; // comma-separated list in URL
  statusIds: string | undefined; // comma-separated list in URL
  testId: string | undefined;
  beforeTestId: string | undefined;
  afterTestId: string | undefined;
};

export default TestsUrlParams;

export type TestsUrlFilters = Omit<
  TestsUrlParams,
  | 'page'
  | 'pageSize'
  | 'testId'
  | 'beforeTestId'
  | 'afterTestId'
  | 'entityTypes'
  | 'statusIds'
  | 'attr'
  | 'correlationId'
> & {
  entityTypes?: ('beforeTest' | 'test' | 'afterTest')[] | undefined;
  statusIds?: string[] | undefined;
  attr?: string[];
  correlationId?: string | undefined;
};
