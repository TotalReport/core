export type LaunchesUrlParams = {
  page: number;
  pageSize: number;
  'title~cnt': string | undefined;
  'attr': string | undefined;
  selectedLaunchId: string | undefined;
};

export default LaunchesUrlParams;

export type LaunchesUrlFilters = Omit<
  LaunchesUrlParams,
  'page' | 'pageSize' | 'selectedLaunchId' | 'attr'
> & {
  attr?: string[];
};
