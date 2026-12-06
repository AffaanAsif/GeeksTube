import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { apiServer, SITE } from "@/lib/server";
import { TOPICS, topicBySlug } from "@/lib/topics";

type Props = { params: Promise<{ topic: string }> };
type Vid = { video_id: string; title: string; channel: string; duration: number; course?: boolean };

// Rendered per request (the video list itself is cached for an hour), so a sleeping backend at build
// time can never freeze an empty page into the cache.
export const dynamic = "force-dynamic";

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const t = topicBySlug((await params).topic);
  if (!t) return { title: "Not found", robots: { index: false } };
  return {
    title: t.title,
    description: t.intro.slice(0, 200),
    alternates: { canonical: `/learn/${t.slug}` },
    openGraph: { type: "website", url: `${SITE}/learn/${t.slug}`, title: t.title, description: t.intro.slice(0, 200) },
  };
}

function len(sec: number) {
  const h = Math.floor(sec / 3600), m = Math.round((sec % 3600) / 60);
  return h ? `${h} h ${m} min` : `${m} min`;
}

export default async function TopicPage({ params }: Props) {
  const t = topicBySlug((await params).topic);
  if (!t) notFound();
  const feed = await apiServer<{ videos: Vid[] }>(`/api/feed?cat=${encodeURIComponent(t.cat)}&limit=40&seed=3`, 3600, 9000);
  const vids = feed?.videos ?? [];
  const courses = vids.filter((v) => v.course);
  const singles = vids.filter((v) => !v.course);
  const ld = {
    "@context": "https://schema.org",
    "@graph": [
      { "@type": "FAQPage", mainEntity: t.faq.map(([q, a]) => ({ "@type": "Question", name: q, acceptedAnswer: { "@type": "Answer", text: a } })) },
      { "@type": "BreadcrumbList", itemListElement: [
        { "@type": "ListItem", position: 1, name: "Home", item: SITE },
        { "@type": "ListItem", position: 2, name: "Learn", item: `${SITE}/learn` },
        { "@type": "ListItem", position: 3, name: t.name, item: `${SITE}/learn/${t.slug}` },
      ] },
    ],
  };
  const list = (items: Vid[]) => (
    <ul>
      {items.map((v) => (
        <li key={v.video_id}>
          <Link href={`/video/${encodeURIComponent(v.video_id)}`}>{v.title}</Link> <small>{v.channel} · {len(v.duration)}</small>
        </li>
      ))}
    </ul>
  );
  return (
    <article style={{ maxWidth: 860, margin: "0 auto", padding: "16px 0" }}>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(ld) }} />
      <nav aria-label="Breadcrumb" className="sub small"><Link href="/">Home</Link> / <Link href="/learn">Learn</Link> / {t.name}</nav>
      <h1>{t.h1}</h1>
      <p>{t.intro}</p>
      {courses.length > 0 && (<><h2>Full {t.name} courses</h2>{list(courses)}</>)}
      {singles.length > 0 && (<><h2>Best {t.name} videos and tutorials</h2>{list(singles)}</>)}
      {vids.length === 0 && <p>Videos are loading. Please refresh in a moment.</p>}
      <h2>Frequently asked questions</h2>
      {t.faq.map(([q, a]) => (<div key={q}><h3>{q}</h3><p>{a}</p></div>))}
      <h2>More topics</h2>
      <p>{TOPICS.filter((x) => x.slug !== t.slug).map((x, i) => (<span key={x.slug}>{i ? " · " : ""}<Link href={`/learn/${x.slug}`}>{x.name}</Link></span>))}</p>
    </article>
  );
}
