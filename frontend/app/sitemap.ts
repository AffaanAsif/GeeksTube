import type { MetadataRoute } from "next";
import { apiServer, SITE } from "@/lib/server";
import { ALL_SLUGS } from "@/lib/labdata";
import { LAB_TOPIC_SLUGS } from "@/lib/labtopics";
import { TOPICS } from "@/lib/topics";
import { videoIsRich } from "@/lib/videoGate";

// Rendered per request; the API calls inside are cached for an hour. A failed API call throws, so a stub sitemap is never cached.
export const dynamic = "force-dynamic";

const PAGES: [string, number, MetadataRoute.Sitemap[number]["changeFrequency"]][] = [
  ["/", 1.0, "daily"], ["/courses", 0.9, "daily"], ["/browse", 0.8, "daily"], ["/categories", 0.8, "weekly"],
  ["/roadmaps", 0.8, "weekly"], ["/repos", 0.8, "weekly"], ["/shorts", 0.6, "daily"], ["/problems", 0.6, "weekly"],
  ["/quiz", 0.5, "weekly"], ["/topics", 0.8, "weekly"], ["/topics/linux", 0.9, "weekly"], ["/topics/python", 0.9, "weekly"], ["/terminal", 0.5, "monthly"], ["/lab", 0.9, "weekly"], ["/how-it-works", 0.5, "monthly"], ["/faq", 0.5, "monthly"],
  ["/about", 0.5, "monthly"], ["/contact", 0.4, "yearly"], ["/how-we-choose", 0.5, "monthly"], ["/sources", 0.4, "monthly"], ["/privacy", 0.3, "yearly"], ["/terms", 0.3, "yearly"], ["/changelog", 0.4, "weekly"],
];

type Feed = { videos: { video_id: string; course?: boolean; outcomes?: string[]; evidence?: unknown[]; bridge?: string | null; threads?: number }[] };
type Roads = { slug: string }[];

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  // No lastModified: stamping every URL with "now" teaches search engines to ignore the field.
  const out: MetadataRoute.Sitemap = PAGES.map(([path, priority, changeFrequency]) => ({
    url: SITE + path, changeFrequency, priority,
  }));
  // Eight pages of 100 videos plus four pages of 100 full courses: about 1,000 video URLs that are all
  // in the library, in a fixed order so the list stays stable between builds.
  const pages = (mode: string, n: number) =>
    Array.from({ length: n }, (_, i) => apiServer<Feed>(`/api/feed?limit=100&offset=${i * 100}&seed=7&mode=${mode}`, 3600, 12000, { strict: true }));
  const [roads, ...feeds] = await Promise.all([apiServer<Roads>("/api/roadmaps", 3600, 9000, { strict: true }), ...pages("all", 8), ...pages("longs", 4)]);
  const rich = new Set(feeds.flatMap((f) => f?.videos ?? []).filter(videoIsRich).map((v) => v.video_id)).size;
  for (const t of TOPICS) if (!["linux", "python"].includes(t.slug)) out.push({ url: `${SITE}/topics/${t.slug}`, changeFrequency: "weekly", priority: 0.7 });
  for (const s of LAB_TOPIC_SLUGS) out.push({ url: `${SITE}/lab/topic/${s}`, changeFrequency: "monthly", priority: 0.8 });
  for (const s of ALL_SLUGS) out.push({ url: `${SITE}/lab/${s}`, changeFrequency: "monthly", priority: 0.6 });
  for (let i = 1; i <= Math.max(1, Math.ceil(rich / 100)); i++) out.push({ url: `${SITE}/library${i > 1 ? "/" + i : ""}`, changeFrequency: "weekly", priority: 0.7 });
  for (const r of roads ?? []) out.push({ url: `${SITE}/roadmaps/${r.slug}`, changeFrequency: "monthly", priority: 0.7 });
  const seen = new Set<string>();
  for (const v of feeds.flatMap((f) => f?.videos ?? [])) {
    if (seen.has(v.video_id) || !videoIsRich(v)) continue;
    seen.add(v.video_id);
    out.push({ url: `${SITE}/video/${encodeURIComponent(v.video_id)}`, changeFrequency: "monthly", priority: 0.6 });
  }
  return out;
}
