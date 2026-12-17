import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { LIBRARY_PAGE_SIZE, libraryVideos } from "@/lib/library";

// A plain, server-rendered list of every video page, so search engines can reach each one by
// following links instead of relying only on the sitemap.
type Props = { params: Promise<{ page?: string[] }> };

export const revalidate = 3600;

function pageNumber(p?: string[]): number | null {
  if (!p || p.length === 0) return 1;
  if (p.length !== 1 || !/^[0-9]+$/.test(p[0])) return null;
  const n = Number(p[0]);
  return n >= 2 ? n : null;
}

const path = (n: number) => (n === 1 ? "/library" : `/library/${n}`);

function mins(sec: number) {
  const h = Math.floor(sec / 3600), m = Math.round((sec % 3600) / 60);
  return h ? `${h} h ${m} min` : `${m} min`;
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const n = pageNumber((await params).page);
  const title = n && n > 1 ? `All videos, page ${n}` : "All videos";
  return {
    title,
    description: "Every programming video and free course in the GeeksTube library, grouped by topic.",
    alternates: { canonical: path(n ?? 1) },
  };
}

export default async function LibraryPage({ params }: Props) {
  const n = pageNumber((await params).page);
  if (!n) notFound();
  const all = await libraryVideos(true);
  const pages = Math.max(1, Math.ceil(all.length / LIBRARY_PAGE_SIZE));
  if (n > pages) notFound();
  const items = all.slice((n - 1) * LIBRARY_PAGE_SIZE, n * LIBRARY_PAGE_SIZE);
  const groups = new Map<string, typeof items>();
  for (const v of items) {
    const key = v.course ? "Full courses" : v.categories?.[0] || "More videos";
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key)!.push(v);
  }
  return (
    <article style={{ maxWidth: 860, margin: "0 auto", padding: "16px 0" }}>
      <nav aria-label="Breadcrumb" className="sub small"><Link href="/">Home</Link> / <Link href="/library">All videos</Link></nav>
      <h1>All videos{n > 1 ? `, page ${n}` : ""}</h1>
      <p className="sub">Every video and free course in the GeeksTube library, {all.length} in total. Page {n} of {pages}.</p>
      {[...groups.entries()].map(([name, vids]) => (
        <section key={name}>
          <h2>{name}</h2>
          <ul>
            {vids.map((v) => (
              <li key={v.video_id}>
                <Link href={`/video/${encodeURIComponent(v.video_id)}`}>{v.title}</Link>{" "}
                <span className="sub small">by {v.channel} · {mins(v.duration)}</span>
              </li>
            ))}
          </ul>
        </section>
      ))}
      <nav aria-label="Pages" className="sub" style={{ display: "flex", gap: 12, flexWrap: "wrap", marginTop: 24 }}>
        {n > 1 && <Link href={path(n - 1)} rel="prev">Previous</Link>}
        {Array.from({ length: pages }, (_, i) => i + 1).map((p) =>
          p === n ? <b key={p}>{p}</b> : <Link key={p} href={path(p)}>{p}</Link>,
        )}
        {n < pages && <Link href={path(n + 1)} rel="next">Next</Link>}
      </nav>
    </article>
  );
}
