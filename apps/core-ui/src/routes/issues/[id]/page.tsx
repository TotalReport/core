import { useParams } from '@modern-js/runtime/router';
import { IssueDetails } from '@/containers/issues/issue-details.jsx';

export default function IssueDetailsPage() {
  const { id } = useParams();
  return <IssueDetails issueId={id ?? ''} />;
}
