import Link from "next/link";
import type { Metadata } from "next";
import HomeClient from "@/components/HomeClient";

export const metadata: Metadata = {
  description: "Programming videos that developers actually recommend, taken from real discussions on Hacker News, Stack Exchange and developer forums. Plus free full courses and step-by-step roadmaps.",
  alternates: { canonical: "/" },
  openGraph: { type: "website", url: "https://www.geekstube.tech", siteName: "GeeksTube", title: "GeeksTube: programming videos developers actually recommend", description: "Programming videos that developers actually recommend, taken from real discussions on Hacker News, Stack Exchange and developer forums. Plus free full courses and step-by-step roadmaps.", locale: "en_US" },
};

const API = (process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000").replace(/\/$/, "");

type Item = { video_id: string; title: string; channel: string };

// Fetched on the server (and cached for 10 minutes), so search engines get real text and links
// even before the browser app below has loaded, and even if the API is slow to wake up.
async function topVideos(): Promise<Item[]> {
  try {
    const ctl = new AbortController();
    const t = setTimeout(() => ctl.abort(), 6000);
    const r = await fetch(`${API}/api/feed?limit=24&seed=1`, { next: { revalidate: 600 }, signal: ctl.signal });
    clearTimeout(t);
    if (!r.ok) return [];
    const j = await r.json();
    return (j.videos ?? []).map((v: Item) => ({ video_id: v.video_id, title: v.title, channel: v.channel }));
  } catch {
    return [];
  }
}

export default async function HomePage() {
  const top = await topVideos();
  return (
    <>
      <section style={{ margin: "4px 0 18px", maxWidth: 820 }}>
        <h1 style={{ margin: "0 0 8px", fontSize: "clamp(24px, 4vw, 34px)", lineHeight: 1.15, letterSpacing: "-0.02em" }}>
          Programming videos developers actually recommend
        </h1>
        <p style={{ margin: "0 0 12px", color: "var(--text-2)", fontSize: 15, lineHeight: 1.5 }}>
          Every video here was recommended by real people in real discussions, on Hacker News, Stack Exchange and
          developer forums. Open a video to read what they said about it. Free courses and step-by-step roadmaps too.
        </p>
        <p style={{ margin: 0, fontSize: 14, display: "flex", gap: 16, flexWrap: "wrap" }}>
          <Link href="/categories">Browse by topic</Link>
          <Link href="/roadmaps">Roadmaps</Link>
          <Link href="/courses">Free courses</Link>
          <Link href="/how-we-choose">How videos are chosen</Link>
        </p>
      </section>
      {top.length > 0 && (
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{
            __html: JSON.stringify({
              "@context": "https://schema.org",
              "@type": "ItemList",
              name: "Popular programming videos on GeeksTube",
              itemListElement: top.slice(0, 20).map((v, i) => ({ "@type": "ListItem", position: i + 1, name: v.title, url: `https://www.geekstube.tech/video/${encodeURIComponent(v.video_id)}` })),
            }),
          }}
        />
      )}
      <HomeClient />
      <section className="about-seo" style={{ margin: "32px 0 24px", maxWidth: 900 }}>
        <h2>Learn tech without the noise</h2>
        <p>
          GeeksTube collects the programming videos and full free courses that developers actually recommend, so you
          spend your time learning instead of searching. Browse by topic, follow a roadmap, or describe a
          problem and get videos that solve it.
        </p>
        <p>
          <Link href="/learn">Learn for free</Link> · <Link href="/learn/python">Python</Link> · <Link href="/learn/web-development">Web development</Link> · <Link href="/learn/machine-learning">Machine learning</Link> · <Link href="/courses">Free courses</Link> · <Link href="/roadmaps">Roadmaps</Link> ·{" "}
          <Link href="/categories">Topics</Link> · <Link href="/shorts">Shorts</Link> ·{" "}
          <Link href="/problems">Solve a problem</Link> ·{" "}
          <Link href="/how-it-works">How it works</Link>
        </p>
        {top.length > 0 && (
          <>
            <h2>Popular right now</h2>
            <ul>
              {top.map((v) => (
                <li key={v.video_id}>
                  <Link href={`/video/${encodeURIComponent(v.video_id)}`}>{v.title}</Link> <small>{v.channel}</small>
                </li>
              ))}
            </ul>
          </>
        )}
      </section>
    </>
  );
}
