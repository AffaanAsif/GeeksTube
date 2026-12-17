import { apiServer } from "@/lib/server";
import type { FeedVideo } from "@/lib/types";
import { videoIsRich } from "@/lib/videoGate";

type Feed = { videos: FeedVideo[] };

// The same feed pages the sitemap reads (same URLs, so the same one-hour cache): eight pages of
// 100 videos plus four pages of 100 full courses, in a fixed order so links stay stable.
const feedPage = (mode: string, i: number, strict = false) =>
  apiServer<Feed>(`/api/feed?limit=100&offset=${i * 100}&seed=7&mode=${mode}`, 3600, 12000, { strict });

export const LIBRARY_PAGE_SIZE = 100;

// Every video worth indexing, once each, in a stable order.
export async function libraryVideos(strict = false): Promise<FeedVideo[]> {
  const feeds = await Promise.all([
    ...Array.from({ length: 8 }, (_, i) => feedPage("all", i, strict)),
    ...Array.from({ length: 4 }, (_, i) => feedPage("longs", i, strict)),
  ]);
  const seen = new Set<string>();
  const out: FeedVideo[] = [];
  for (const v of feeds.flatMap((f) => f?.videos ?? [])) {
    if (seen.has(v.video_id) || !videoIsRich(v)) continue;
    seen.add(v.video_id);
    out.push(v);
  }
  return out;
}

// A few other videos to link from a video page. Picked from one cached feed page chosen by the
// video's id, so every page links to a different, stable set and no page is a dead end.
export async function relatedVideos(id: string, n = 8): Promise<FeedVideo[]> {
  let h = 0;
  for (const c of id) h = (h * 31 + c.charCodeAt(0)) >>> 0;
  const feed = await feedPage("all", h % 8);
  const list = (feed?.videos ?? []).filter((v) => v.video_id !== id && videoIsRich(v));
  if (!list.length) return [];
  const start = h % list.length;
  return Array.from({ length: Math.min(n, list.length) }, (_, i) => list[(start + i) % list.length]);
}
