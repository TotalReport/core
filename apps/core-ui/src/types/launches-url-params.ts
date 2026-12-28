export type LaunchesUrlParams = {
  page: number;
  pageSize: number;
  'name~cnt': string | undefined;
  attr: string | undefined;
  savedFilterId: string | undefined;
  selectedLaunchId: string | undefined;
};

export default LaunchesUrlParams;

export type LaunchesUrlFilters = Omit<
  LaunchesUrlParams,
  'page' | 'pageSize' | 'selectedLaunchId' | 'attr' | 'savedFilterId'
> & {
  attr?: string[];
  savedFilterId?: string;
};
