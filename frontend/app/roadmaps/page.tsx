import { apiServer } from "@/lib/server";
import type { RoadmapSummary } from "@/lib/types";
import RoadmapsClient from "./RoadmapsClient";

export const revalidate = 3600;

// The list is fetched on the server so every roadmap link is in the HTML. If the API is asleep,
// the client component loads it in the browser instead.
export default async function RoadmapsPage() {
  const items = await apiServer<RoadmapSummary[]>("/api/roadmaps");
  return <RoadmapsClient initial={items} />;
}
