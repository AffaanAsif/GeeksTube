import type { Activity } from "./store";

// Points are simple and honest: 1 per minute learned, 5 per video, 3 per note.
export const NAMES = ["Newcomer", "Beginner", "Explorer", "Learner", "Builder", "Practitioner", "Pro", "Expert"];
const need = (level: number) => 25 * level * (level - 1); // level 1 = 0, 2 = 50, 3 = 150, 4 = 300 ...

export function pointsOf(act: Activity[], notes: number): number {
  return act.reduce((s, a) => s + a.minutes, 0) + act.length * 5 + notes * 3;
}

export function levelOf(points: number) {
  let level = 1;
  while (points >= need(level + 1)) level++;
  const from = need(level);
  const to = need(level + 1);
  return { level, name: NAMES[Math.min(level, NAMES.length) - 1], points, from, to, pct: Math.round(((points - from) / (to - from)) * 100) };
}

export type Badge = { id: string; label: string; hint: string; icon: string; earned: boolean };

export function badgesOf(o: { videos: number; hours: number; streak: number; notes: number; days: number }): Badge[] {
  return [
    { id: "first", label: "First video", hint: "Watch one video", icon: "player-play", earned: o.videos >= 1 },
    { id: "s3", label: "3 day streak", hint: "Learn 3 days in a row", icon: "flame", earned: o.streak >= 3 },
    { id: "s7", label: "7 day streak", hint: "Learn 7 days in a row", icon: "flame", earned: o.streak >= 7 },
    { id: "v10", label: "10 videos", hint: "Watch 10 videos", icon: "movie", earned: o.videos >= 10 },
    { id: "h10", label: "10 hours", hint: "Learn for 10 hours", icon: "clock", earned: o.hours >= 10 },
    { id: "n1", label: "Note taker", hint: "Write your first note", icon: "notes", earned: o.notes >= 1 },
    { id: "d14", label: "14 active days", hint: "Learn on 14 different days", icon: "calendar", earned: o.days >= 14 },
  ];
}
