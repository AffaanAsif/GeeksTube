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
