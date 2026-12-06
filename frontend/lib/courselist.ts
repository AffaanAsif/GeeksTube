const BASE = (process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000").replace(/\/$/, "");

export type CourseCard = {
  course_id: string;
  title: string;
  channel: string;
  thumbnail: string;
  topics: string;
  level: string | null;
  lectures: number;
  seconds: number;
  threads: number;
  upvotes: number;
};

export type Lecture = { pos: number; video_id: string; title: string; duration: number; thumbnail: string };

export type CourseDetail = CourseCard & {
  description: string;
  evidence: { source: string; url: string; votes: number }[];
  items: Lecture[];
};

async function get<T>(path: string): Promise<T> {
  const res = await fetch(`${BASE}${path}`);
  if (!res.ok) throw new Error(`Request failed (${res.status})`);
  return res.json() as Promise<T>;
}

export function getRecommendedCourses(topic = "", limit = 12) {
  const p = new URLSearchParams({ limit: String(limit) });
  if (topic) p.set("topic", topic);
  return get<{ courses: CourseCard[]; total: number }>(`/api/recommended-courses?${p}`);
}

export function getRecommendedCourse(id: string) {
  return get<CourseDetail>(`/api/recommended-courses/${encodeURIComponent(id)}`);
}

/** "12 h 5 min" or "45 min" */
export function hoursLabel(seconds: number): string {
  const m = Math.round(seconds / 60);
  const h = Math.floor(m / 60);
  return h > 0 ? `${h} h${m % 60 ? ` ${m % 60} min` : ""}` : `${m} min`;
}

export function courseHref(id: string, video?: string) {
  return `/course?id=${encodeURIComponent(id)}${video ? `&v=${encodeURIComponent(video)}` : ""}`;
}

/** Lectures the viewer finished, kept in this browser only. */
export function doneKey(id: string) {
  return `gt_course_done_${id}`;
}
export function readDone(id: string): string[] {
  try {
    const raw = localStorage.getItem(doneKey(id));
    return raw ? (JSON.parse(raw) as string[]) : [];
  } catch {
    return [];
  }
}
export function writeDone(id: string, done: string[]) {
  try {
    localStorage.setItem(doneKey(id), JSON.stringify(done));
  } catch { /* storage unavailable */ }
}
