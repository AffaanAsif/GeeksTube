"use client";

import type { VideoResult } from "./types";

// Small helpers around localStorage for history and saved videos. Safe to call anywhere.
function read<T>(key: string, fallback: T): T {
  try {
    const raw = window.localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}

function write(key: string, value: unknown) {
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
  } catch {
    /* storage full or blocked: ignore */
  }
}

export type HistoryItem = { video: VideoResult; query: string; at: number };

export const getHistory = (): HistoryItem[] => read<HistoryItem[]>("gf_history", []);

export function addHistory(video: VideoResult, query: string) {
  const rest = getHistory().filter((h) => h.video.video_id !== video.video_id);
  write("gf_history", [{ video, query, at: Date.now() }, ...rest].slice(0, 50));
}

export const getSaved = (): VideoResult[] => read<VideoResult[]>("gf_saved", []);

export function isSaved(id: string): boolean {
  return getSaved().some((v) => v.video_id === id);
}

export function toggleSaved(video: VideoResult): boolean {
  const list = getSaved();
  const exists = list.some((v) => v.video_id === video.video_id);
  write("gf_saved", exists ? list.filter((v) => v.video_id !== video.video_id) : [video, ...list]);
  return !exists;
}

export const getRecentQueries = (): string[] => read<string[]>("gf_queries", []);

export function addQuery(q: string) {
  const rest = getRecentQueries().filter((x) => x !== q);
  write("gf_queries", [q, ...rest].slice(0, 10));
}

export const getLiked = (): VideoResult[] => read<VideoResult[]>("gf_liked", []);

export function isLiked(id: string): boolean {
  return getLiked().some((v) => v.video_id === id);
}

export function toggleLiked(video: VideoResult): boolean {
  const list = getLiked();
  const exists = list.some((v) => v.video_id === video.video_id);
  write("gf_liked", exists ? list.filter((v) => v.video_id !== video.video_id) : [video, ...list]);
  return !exists;
}

export type Playlist = { id: string; name: string; videos: VideoResult[] };

export const getPlaylists = (): Playlist[] => read<Playlist[]>("gf_playlists", []);
const savePlaylists = (p: Playlist[]) => write("gf_playlists", p);

export function createPlaylist(name: string): Playlist[] {
  const list = [...getPlaylists(), { id: String(Date.now()), name: name.trim() || "Untitled", videos: [] }];
  savePlaylists(list);
  return list;
}

export function deletePlaylist(id: string): Playlist[] {
  const list = getPlaylists().filter((p) => p.id !== id);
  savePlaylists(list);
  return list;
}

export function addToPlaylist(id: string, video: VideoResult): Playlist[] {
  const list = getPlaylists().map((p) =>
    p.id === id && !p.videos.some((v) => v.video_id === video.video_id)
      ? { ...p, videos: [video, ...p.videos] }
      : p,
  );
  savePlaylists(list);
  return list;
}

export function removeFromPlaylist(id: string, videoId: string): Playlist[] {
  const list = getPlaylists().map((p) =>
    p.id === id ? { ...p, videos: p.videos.filter((v) => v.video_id !== videoId) } : p,
  );
  savePlaylists(list);
  return list;
}

// Learning activity: one entry per video per day, used for the streak and the weekly chart
export type Activity = { day: string; id: string; title: string; minutes: number };
export const dayKey = (d = new Date()) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
export const getActivity = (): Activity[] => read<Activity[]>("gf_activity", []);

export function logActivity(video: VideoResult) {
  const day = dayKey();
  const list = getActivity();
  if (list.some((a) => a.day === day && a.id === video.video_id)) return;
  const seg = video.segment.end > video.segment.start ? video.segment.end - video.segment.start : video.duration;
  write("gf_activity", [...list, { day, id: video.video_id, title: video.title, minutes: Math.max(1, Math.round(seg / 60)) }].slice(-1500));
}

/** Consecutive days with activity, ending today (or yesterday, so the streak is not lost before you study today). */
export function streak(list: Activity[]): number {
  const days = new Set(list.map((a) => a.day));
  const d = new Date();
  if (!days.has(dayKey(d))) d.setDate(d.getDate() - 1);
  let n = 0;
  while (days.has(dayKey(d))) {
    n++;
    d.setDate(d.getDate() - 1);
  }
  return n;
}

export const getGoal = (): number => read<number>("gf_goal", 30);
export const setGoal = (m: number) => write("gf_goal", m);

// Personal notes, one text per video
export const getAllNotes = () => read<Record<string, { text: string; title: string }>>("gf_notes_v2", {});
export const getNote = (id: string): string => getAllNotes()[id]?.text ?? "";
export function setNote(id: string, title: string, text: string) {
  const all = getAllNotes();
  if (text.trim()) all[id] = { text, title };
  else delete all[id];
  write("gf_notes_v2", all);
}

// Timestamped notes: many short notes per video, each pinned to a moment
export type TNote = { id: string; t: number; text: string };
export const getTNotes = (id: string): TNote[] => (read<Record<string, { title: string; items: TNote[] }>>("gf_tnotes_v1", {})[id]?.items ?? []);
export const getAllTNotes = () => read<Record<string, { title: string; items: TNote[] }>>("gf_tnotes_v1", {});
export function setTNotes(id: string, title: string, items: TNote[]) {
  const all = read<Record<string, { title: string; items: TNote[] }>>("gf_tnotes_v1", {});
  if (items.length) all[id] = { title, items };
  else delete all[id];
  write("gf_tnotes_v1", all);
}

export type Settings = { autoplay: boolean };
export const getSettings = (): Settings => ({ autoplay: true, ...read<Partial<Settings>>("gf_settings", {}) });
export const setSettings = (s: Settings) => write("gf_settings", s);

export function clearData(keys: string[]) {
  try {
    keys.forEach((k) => window.localStorage.removeItem(k));
  } catch {
    /* ignore */
  }
}
