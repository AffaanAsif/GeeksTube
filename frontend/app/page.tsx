import type { Metadata } from "next";
import HomeClient from "@/components/HomeClient";
import type { FeedResponse } from "@/lib/types";

export const metadata: Metadata = {
  description: "Programming videos that developers actually recommend, taken from real discussions on Hacker News, Stack Exchange and developer forums. Plus free full courses and step-by-step roadmaps.",
  alternates: { canonical: "/" },
  openGraph: { type: "website", url: "https://www.geekstube.tech", siteName: "GeeksTube", title: "GeeksTube: programming videos developers actually recommend", description: "Programming videos that developers actually recommend, taken from real discussions on Hacker News, Stack Exchange and developer forums. Plus free full courses and step-by-step roadmaps.", locale: "en_US" },
};

const API = (process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000").replace(/\/$/, "");

// The first page of the feed, fetched on the server and cached for 10 minutes. It goes into the HTML,
// so the first thumbnails start loading at once (fast LCP) and search engines see real links.
async function firstPage(): Promise<FeedResponse | null> {
  try {
    const ctl = new AbortController();
    const t = setTimeout(() => ctl.abort(), 6000);
    const r = await fetch(`${API}/api/feed?limit=24&seed=1`, { next: { revalidate: 600 }, signal: ctl.signal });
    clearTimeout(t);
    if (!r.ok) return null;
    const j = (await r.json()) as FeedResponse;
    if (!j.videos?.length) return null;
    // The grid needs no category tree, and it is the heaviest part of the response.
    return { ...j, tree: [], seed: j.seed ?? 1 };
  } catch {
    return null;
  }
}

export default async function HomePage() {
  const initial = await firstPage();
  const top = initial?.videos ?? [];
  return (
    <>
      <h1 className="sr-only">GeeksTube: programming videos developers actually recommend</h1>
      <h2 className="sr-only">Recommended programming videos</h2>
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
      <HomeClient initial={initial} />
    </>
  );
}
