import type { MetadataRoute } from "next";
import { apiServer, SITE } from "@/lib/server";
import { TOPICS } from "@/lib/topics";

export const revalidate = 3600;

const PAGES: [string, number, MetadataRoute.Sitemap[number]["changeFrequency"]][] = [
  ["/", 1.0, "daily"], ["/courses", 0.9, "daily"], ["/browse", 0.8, "daily"], ["/categories", 0.8, "weekly"],
  ["/roadmaps", 0.8, "weekly"], ["/repos", 0.8, "weekly"], ["/shorts", 0.6, "daily"], ["/problems", 0.6, "weekly"],
  ["/learn", 0.9, "weekly"], ["/quiz", 0.5, "weekly"], ["/how-it-works", 0.5, "monthly"],
  ["/about", 0.5, "monthly"], ["/how-we-choose", 0.5, "monthly"], ["/sources", 0.4, "monthly"], ["/privacy", 0.3, "yearly"], ["/terms", 0.3, "yearly"], ["/changelog", 0.4, "weekly"],
];

type Feed = { videos: { video_id: string }[] };
type Roads = { slug: string }[];

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  // No lastModified: stamping every URL with "now" teaches search engines to ignore the field.
  const out: MetadataRoute.Sitemap = PAGES.map(([path, priority, changeFrequency]) => ({
    url: SITE + path, changeFrequency, priority,
  }));
  // Eight pages of 100 videos plus four pages of 100 full courses: about 1,000 video URLs that are all
  // in the library, in a fixed order so the list stays stable between builds.
  const pages = (mode: string, n: number) =>
    Array.from({ length: n }, (_, i) => apiServer<Feed>(`/api/feed?limit=100&offset=${i * 100}&seed=7&mode=${mode}`, 3600, 12000));
  const [roads, ...feeds] = await Promise.all([apiServer<Roads>("/api/roadmaps"), ...pages("all", 8), ...pages("longs", 4)]);
  for (const t of TOPICS) out.push({ url: `${SITE}/learn/${t.slug}`, changeFrequency: "weekly", priority: 0.9 });
  for (const r of roads ?? []) out.push({ url: `${SITE}/roadmaps/${r.slug}`, changeFrequency: "monthly", priority: 0.7 });
  const seen = new Set<string>();
  for (const v of feeds.flatMap((f) => f?.videos ?? [])) {
    if (seen.has(v.video_id)) continue;
    seen.add(v.video_id);
    out.push({ url: `${SITE}/video/${encodeURIComponent(v.video_id)}`, changeFrequency: "monthly", priority: 0.6 });
  }
  return out;
}
