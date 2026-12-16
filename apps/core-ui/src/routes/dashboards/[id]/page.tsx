import { useParams } from '@modern-js/runtime/router';
import { DashboardDetail } from '@/containers/dashboards/dashboard-detail.jsx';

export const title = 'Dashboard - Total Report';

export default function DashboardDetailPage() {
  const { id } = useParams();
  return <DashboardDetail dashboardId={id ?? ''} />;
}
