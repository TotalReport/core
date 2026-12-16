import { DashboardsList } from '@/containers/dashboards/dashboards-list.jsx';
import { useUrlParams } from '@/hooks/url/use-url-params.jsx';

export const title = 'Dashboards - Total Report';

export default function DashboardsPage() {
  const { useParams } = useUrlParams();
  const { urlParams, setUrlParams } = useParams<{
    page: number;
    pageSize: number;
    'title~cnt'?: string;
  }>({
    page: {
      defaultValue: 1,
      constraintFn: value => Math.max(1, value),
    },
    pageSize: {
      defaultValue: 10,
      constraintFn: value => Math.max(1, value),
    },
    'title~cnt': { defaultValue: undefined },
  });

  return (
    <DashboardsList
      pagination={{
        page: urlParams.page,
        pageSize: urlParams.pageSize,
        setPage: page => setUrlParams({ page }),
        setPageSize: pageSize => setUrlParams({ pageSize, page: 1 }),
      }}
      titleContains={urlParams['title~cnt']}
      onTitleContainsChange={value =>
        setUrlParams({ 'title~cnt': value, page: 1 })
      }
    />
  );
}
