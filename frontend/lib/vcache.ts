import type { VideoResult } from "./types";

// Videos the visitor has already seen on a card, kept in memory so the watch page can show details at once.
const seen = new Map<string, VideoResult>();

export function rememberVideo(v: VideoResult) {
  if (seen.size > 400) seen.clear();
  seen.set(v.video_id, v);
}

export const recallVideo = (id: string) => seen.get(id) ?? null;

// Fast fallback for a direct link: title and channel straight from YouTube, no server wait.
export async function quickVideo(id: string): Promise<VideoResult | null> {
  if (!/^[\w-]{11}$/.test(id)) return null;
  try {
    const r = await fetch(`https://www.youtube.com/oembed?format=json&url=${encodeURIComponent("https://www.youtube.com/watch?v=" + id)}`);
    if (!r.ok) return null;
    const j = await r.json();
    return {
      video_id: id, title: j.title ?? "Video", channel: j.author_name ?? "", duration: 0, thumbnail: j.thumbnail_url ?? "",
      published: null, segment: { start: 0, end: 0 } as VideoResult["segment"], threads: 0, upvotes: 0, worked: 0, sources: {},
      level: null, outcomes: [], bridge: null, verdict: null, evidence: [], score: 0, platform: "youtube",
    };
  } catch { return null; }
}
