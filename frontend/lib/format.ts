export function clock(total: number): string {
  const t = Math.max(0, Math.round(total));
  const h = Math.floor(t / 3600);
  const m = Math.floor((t % 3600) / 60);
  const s = t % 60;
  const ss = String(s).padStart(2, "0");
  return h > 0 ? `${h}:${String(m).padStart(2, "0")}:${ss}` : `${m}:${ss}`;
}

export function range(start: number, end: number): string {
  return `${clock(start)} to ${clock(end)}`;
}

export function plural(n: number, one: string, many?: string): string {
  return `${n} ${n === 1 ? one : many ?? one + "s"}`;
}

const COLORS = ["#1f4e79", "#6c3483", "#b03a2e", "#1d6f42", "#9a6a00", "#2c3e50", "#7b241c", "#0e6655"];
export function colorFor(id: string): string {
  let h = 0;
  for (const c of id) h = (h * 31 + c.charCodeAt(0)) >>> 0;
  return COLORS[h % COLORS.length];
}

export const SOURCE_LABEL: Record<string, string> = {
  reddit: "Reddit",
  stackexchange: "Stack Exchange",
  hackernews: "Hacker News",
  github: "GitHub lists",
  discourse: "Forums",
  lobsters: "Lobsters",
  lemmy: "Lemmy",
};

export function ago(iso?: string | null): string {
  if (!iso) return "";
  const t = Date.parse(iso);
  if (!t) return "";
  const days = Math.max(0, Math.floor((Date.now() - t) / 86400000));
  if (days < 1) return "today";
  if (days < 30) return `${days} day${days === 1 ? "" : "s"} ago`;
  if (days < 365) { const m = Math.floor(days / 30); return `${m} month${m === 1 ? "" : "s"} ago`; }
  const y = Math.floor(days / 365);
  return `${y} year${y === 1 ? "" : "s"} ago`;
}

export function compact(n: number): string {
  if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(n >= 10_000_000 ? 0 : 1)}M`;
  if (n >= 1_000) return `${Math.round(n / 1_000)}K`;
  return String(n);
}

/** "1:05", "01:05" or "1:02:03" to seconds. Returns null if it is not a time. */
export function parseClock(text: string): number | null {
  const parts = text.trim().split(":");
  if (parts.length > 3) return null;
  if (parts.some((p) => !/^\d+$/.test(p))) return null;
  const n = parts.map(Number);
  if (n.length > 1 && n.slice(1).some((x) => x > 59)) return null;
  return n.reduce((a, x) => a * 60 + x, 0);
}
