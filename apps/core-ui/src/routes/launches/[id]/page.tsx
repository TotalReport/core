import LaunchDetails from "@/containers/launch-details/launch-details.jsx";
import { useParams } from "@modern-js/runtime/router";

export default function LaunchDetailsPage() {
  const { id } = useParams();

  return <LaunchDetails launchId={Number(id)} />;
}
