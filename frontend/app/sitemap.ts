import type { MetadataRoute } from "next";
import { apiServer, SITE } from "@/lib/server";
import { TOPICS } from "@/lib/topics";

export const revalidate = 3600;

const PAGES: [string, number, MetadataRoute.Sitemap[number]["changeFrequency"]][] = [
  ["/", 1.0, "daily"], ["/courses", 0.9, "daily"], ["/browse", 0.8, "daily"], ["/categories", 0.8, "weekly"],
  ["/roadmaps", 0.8, "weekly"], ["/repos", 0.8, "weekly"], ["/shorts", 0.6, "daily"], ["/problems", 0.6, "weekly"],
  ["/learn", 0.9, "weekly"], ["/how-it-works", 0.5, "monthly"],
  ["/about", 0.5, "monthly"], ["/how-we-choose", 0.5, "monthly"], ["/sources", 0.4, "monthly"], ["/privacy", 0.3, "yearly"], ["/terms", 0.3, "yearly"], ["/changelog", 0.4, "weekly"],
];

type Feed = { videos: { video_id: string }[] };
type Roads = { slug: string }[];

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const now = new Date();
  const out: MetadataRoute.Sitemap = PAGES.map(([path, priority, changeFrequency]) => ({
    url: SITE + path, lastModified: now, changeFrequency, priority,
  }));
  const [roads, feed, courses] = await Promise.all([
    apiServer<Roads>("/api/roadmaps"),
    apiServer<Feed>("/api/feed?limit=60&seed=7", 3600, 10000),
    apiServer<Feed>("/api/feed?limit=60&seed=11&mode=longs", 3600, 10000),
  ]);
  for (const t of TOPICS) out.push({ url: `${SITE}/learn/${t.slug}`, lastModified: now, changeFrequency: "weekly", priority: 0.9 });
  for (const r of roads ?? []) out.push({ url: `${SITE}/roadmaps/${r.slug}`, lastModified: now, changeFrequency: "monthly", priority: 0.7 });
  const seen = new Set<string>();
  for (const v of [...(feed?.videos ?? []), ...(courses?.videos ?? [])]) {
    if (seen.has(v.video_id)) continue;
    seen.add(v.video_id);
    out.push({ url: `${SITE}/video/${encodeURIComponent(v.video_id)}`, lastModified: now, changeFrequency: "monthly", priority: 0.6 });
  }
  return out;
}
