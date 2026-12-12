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
      <HomeClient />
    </>
  );
}
