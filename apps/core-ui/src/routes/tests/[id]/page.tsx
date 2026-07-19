import { TestDetails } from "@/containers/test-details/test-details.jsx";
import { useParams } from "@modern-js/runtime/router";

export default function TestDetailsPage() {
  const { id } = useParams();

  return <TestDetails entityId={Number(id)} />;
}
