// Server-side fetch helper for pages that search engines read. Cached, with a timeout so a sleeping
// free-tier backend can never hang a page build or a crawl.
export const SITE = "https://www.geekstube.tech";
const API = (process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000").replace(/\/$/, "");

export class ApiDown extends Error {}

/**
 * Cached server-side fetch. Returns null for a genuine 404.
 * With `strict`, a timeout, network error or 5xx throws ApiDown instead, so Next serves an error (which crawlers retry)
 * rather than caching a "not found" page for an hour while the free-tier backend is waking up.
 */
export async function apiServer<T>(path: string, revalidate = 3600, timeoutMs = 7000, opts: { strict?: boolean } = {}): Promise<T | null> {
  const ctl = new AbortController();
  const t = setTimeout(() => ctl.abort(), timeoutMs);
  try {
    const r = await fetch(API + path, { next: { revalidate }, signal: ctl.signal });
    if (r.status === 404) return null;
    if (!r.ok) {
      if (opts.strict) throw new ApiDown(String(r.status));
      return null;
    }
    return (await r.json()) as T;
  } catch (e) {
    if (opts.strict) throw e instanceof ApiDown ? e : new ApiDown(String(e));
    return null;
  } finally {
    clearTimeout(t);
  }
}

export function isoDuration(sec: number): string {
  const h = Math.floor(sec / 3600), m = Math.floor((sec % 3600) / 60), s = sec % 60;
  return `PT${h ? h + "H" : ""}${m ? m + "M" : ""}${s || (!h && !m) ? s + "S" : ""}`;
}
