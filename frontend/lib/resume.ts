"use client";

import type { VideoResult } from "./types";

// Remembers where you stopped in each video (in this browser only), so you can continue later.
const KEY = "gt_resume_v1";
export type Resume = { video: VideoResult; t: number; dur: number; at: number };

function all(): Record<string, Resume> {
  try {
    return JSON.parse(window.localStorage.getItem(KEY) || "{}") as Record<string, Resume>;
  } catch {
    return {};
  }
}
function put(m: Record<string, Resume>) {
  try {
    window.localStorage.setItem(KEY, JSON.stringify(m));
  } catch {
    /* storage full or blocked: ignore */
  }
}

export const getResume = (id: string): Resume | null => all()[id] ?? null;

export function saveResume(video: VideoResult, t: number) {
  if (!(t >= 10)) return;
  const dur = video.duration || 0;
  const m = all();
  if (dur > 0 && t >= dur - 20) {
    delete m[video.video_id];
    put(m);
    return;
  }
  m[video.video_id] = { video: { ...video, evidence: [], outcomes: [], bridge: null }, t: Math.floor(t), dur, at: Date.now() };
  const keep = Object.entries(m).sort((a, b) => b[1].at - a[1].at).slice(0, 30);
  put(Object.fromEntries(keep));
}

export function dropResume(id: string) {
  const m = all();
  delete m[id];
  put(m);
}

/** Videos you started and have not finished, newest first. */
export function getContinue(limit = 6): Resume[] {
  return Object.values(all())
    .filter((r) => r.t >= 10 && (r.dur <= 0 || r.t < r.dur - 20))
    .sort((a, b) => b.at - a.at)
    .slice(0, limit);
}
