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
