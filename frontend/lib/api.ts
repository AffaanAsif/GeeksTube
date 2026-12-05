import type {
  FeedResponse, HomeResponse, ResourcesResponse, Roadmap, RoadmapSummary, SearchResponse,
} from "./types";

const BASE = (process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000").replace(/\/$/, "");

async function get<T>(path: string): Promise<T> {
  const res = await fetch(`${BASE}${path}`);
  if (!res.ok) throw new Error(`Request failed (${res.status})`);
  return res.json() as Promise<T>;
}

export const getHome = () => get<HomeResponse>("/api/home");
export const search = (q: string) => get<SearchResponse>(`/api/search?q=${encodeURIComponent(q)}`);

export function getResources(
  q: string,
  o: { kind?: "all" | "papers" | "articles"; page?: number; sort?: "cited" | "new" | "relevance"; surveys?: boolean } = {},
) {
  const p = new URLSearchParams({ q });
  if (o.kind) p.set("kind", o.kind);
  if (o.page) p.set("page", String(o.page));
  if (o.sort) p.set("sort", o.sort);
  if (o.surveys) p.set("surveys", "true");
  return get<ResourcesResponse>(`/api/resources?${p.toString()}`);
}
export async function generateRoadmap(body: { goal: string; level: string; hours_per_week: number; background: string }) {
  const res = await fetch(`${BASE}/api/roadmaps/generate`, {
    method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body),
  });
  if (!res.ok) {
    let msg = `Request failed (${res.status})`;
    try { msg = (await res.json()).detail || msg; } catch { /* keep default */ }
    throw new Error(msg);
  }
  return (await res.json()) as Roadmap;
}
export const getRoadmaps = () => get<RoadmapSummary[]>("/api/roadmaps");
export const getRoadmap = (slug: string) => get<Roadmap>(`/api/roadmaps/${encodeURIComponent(slug)}`);

export async function sendFeedback(videoId: string, query: string, solved: boolean) {
  await fetch(`${BASE}/api/feedback`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ video_id: videoId, query, solved }),
  });
}

export function getFeed(
  opts: { cat?: string; dur?: string; limit?: number; offset?: number; seed?: number } = {},
) {
  const p = new URLSearchParams();
  if (opts.cat) p.set("cat", opts.cat);
  if (opts.dur) p.set("dur", opts.dur);
  if (opts.limit) p.set("limit", String(opts.limit));
  if (opts.offset) p.set("offset", String(opts.offset));
  if (opts.seed !== undefined) p.set("seed", String(opts.seed));
  return get<FeedResponse>(`/api/feed?${p.toString()}`);
}
