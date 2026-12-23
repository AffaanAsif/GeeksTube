import type {
  FeedResponse, HomeResponse, PracticeProblem, QuizResponse, VideoResult, ResourcesResponse, Repo, Roadmap, RoadmapSummary, SearchResponse,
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
  opts: { cat?: string; sub?: string; mode?: string; dur?: string; limit?: number; offset?: number; seed?: number } = {},
) {
  const p = new URLSearchParams();
  if (opts.cat) p.set("cat", opts.cat);
  if (opts.sub) p.set("sub", opts.sub);
  if (opts.mode) p.set("mode", opts.mode);
  if (opts.dur) p.set("dur", opts.dur);
  if (opts.limit) p.set("limit", String(opts.limit));
  if (opts.offset) p.set("offset", String(opts.offset));
  if (opts.seed !== undefined) p.set("seed", String(opts.seed));
  return get<FeedResponse>(`/api/feed?${p.toString()}`);
}

export async function getQuiz(topic: string, level: string, n = 5) {
  const res = await fetch(`${BASE}/api/quiz?topic=${encodeURIComponent(topic)}&level=${encodeURIComponent(level)}&n=${n}`);
  if (!res.ok) {
    let msg = `Request failed (${res.status})`;
    try { msg = (await res.json()).detail || msg; } catch { /* keep default */ }
    throw new Error(msg);
  }
  return (await res.json()) as QuizResponse;
}

export type CourseProvider = { slug: string; name: string; blurb: string; site: string; videos: number; category: string };
export type Shelf = { slug: string; name: string; category: string; blurb: string; site: string; count: number; videos: VideoResult[] };
export const getCourseProviders = () =>
  get<{ providers: CourseProvider[]; links: { name: string; url: string; note: string }[] }>("/api/courses");
export const getCourseVideos = (slug: string, q = "") =>
  get<{ provider: string; site: string; videos: VideoResult[] }>(`/api/courses/${encodeURIComponent(slug)}?q=${encodeURIComponent(q)}`);
export const getVideo = (id: string) => get<VideoResult>(`/api/video/${encodeURIComponent(id)}`);

export const getShorts = (o: { q?: string; offset?: number; seed?: number } = {}) =>
  get<{ query: string; videos: VideoResult[]; next_offset: number | null }>(
    `/api/shorts?q=${encodeURIComponent(o.q ?? "")}&offset=${o.offset ?? 0}&limit=12&seed=${o.seed ?? 0}`);

export const getShelves = (category = "", offset = 0, limit = 8) =>
  get<{ shelves: Shelf[]; categories: string[]; total: number }>(`/api/courses/shelves?category=${encodeURIComponent(category === "All" ? "" : category)}&offset=${offset}&limit=${limit}`);
export const searchCourses = (q: string) => get<{ query: string; videos: VideoResult[] }>(`/api/courses/search?q=${encodeURIComponent(q)}`);

export type Problem = {
  kind: "qa" | "issue"; site: string; title: string; url: string; score: number; answers: number;
  tags: string[]; answer: string; answer_score: number;
};
export const getProblems = (q: string, sites = "") =>
  get<{ query: string; sites: Record<string, string>; items: Problem[] }>(`/api/problems?q=${encodeURIComponent(q)}&sites=${encodeURIComponent(sites)}`);

export async function getPractice(o: { videoId?: string; topic?: string; lang?: string; n?: number }) {
  const p = new URLSearchParams();
  if (o.videoId) p.set("video_id", o.videoId);
  if (o.topic) p.set("topic", o.topic);
  if (o.lang) p.set("lang", o.lang);
  p.set("n", String(o.n ?? 3));
  const res = await fetch(`${BASE}/api/practice?${p.toString()}`);
  if (!res.ok) {
    let msg = `Request failed (${res.status})`;
    try { msg = (await res.json()).detail || msg; } catch { /* keep default */ }
    throw new Error(msg);
  }
  return res.json() as Promise<{ title: string; problems: PracticeProblem[] }>;
}

export function getRepos(o: { q?: string; category?: string; level?: string; tag?: string } = {}) {
  const p = new URLSearchParams();
  for (const [k, v] of Object.entries(o)) if (v) p.set(k, v);
  return get<Repo[]>(`/api/repos?${p.toString()}`);
}
export const getRepo = (owner: string, name: string) => get<Repo>(`/api/repos/${encodeURIComponent(owner)}/${encodeURIComponent(name)}`);

export type Explainer = {
  ok: true; tldr: string; model?: string; length?: number;
  sections: { t: number; title: string; points: string[] }[];
  takeaways: string[]; terms: { term: string; meaning: string }[];
};
export async function getExplainer(videoId: string): Promise<Explainer> {
  const res = await fetch(`${BASE}/api/explain/${encodeURIComponent(videoId)}`);
  if (!res.ok) {
    let msg = "The explainer is not available for this video.";
    try { msg = (await res.json()).detail || msg; } catch { /* keep default */ }
    throw new Error(msg);
  }
  return (await res.json()) as Explainer;
}
