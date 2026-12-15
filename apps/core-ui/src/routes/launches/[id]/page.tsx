import { useParams } from '@modern-js/runtime/router';
import LaunchDetails from '@/containers/launch-details/launch-details.jsx';

export default function LaunchDetailsPage() {
  const { id } = useParams();

  return <LaunchDetails launchId={id ?? ''} />;
}
