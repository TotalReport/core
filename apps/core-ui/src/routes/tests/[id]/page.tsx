import { useParams } from '@modern-js/runtime/router';
import { TestDetails } from '@/containers/test-details/test-details.jsx';

export default function TestDetailsPage() {
  const { id } = useParams();

  return <TestDetails entityId={id ?? ''} />;
}
