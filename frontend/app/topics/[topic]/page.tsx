import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { apiServer, SITE } from "@/lib/server";
import { LAB_TOPICS } from "@/lib/labtopics";
import { TOPICS, TOPIC_DESC, topicBySlug } from "@/lib/topics";

type Props = { params: Promise<{ topic: string }> };
type Vid = { video_id: string; title: string; channel: string; duration: number; course?: boolean };

// Rendered per request (the video list itself is cached for an hour), so a sleeping backend at build
// time can never freeze an empty page into the cache.
export const dynamic = "force-dynamic";
export const dynamicParams = false;
export function generateStaticParams() {
  return TOPICS.map((t) => ({ topic: t.slug }));
}

type TopicT = NonNullable<ReturnType<typeof topicBySlug>>;
const topicFeed = async (t: TopicT): Promise<Vid[]> => {
  const all = (await apiServer<{ videos: Vid[] }>(`/api/feed?cat=${encodeURIComponent(t.cat)}${t.sub ? `&sub=${encodeURIComponent(t.sub)}` : ""}&limit=${t.kw ? 100 : 40}&seed=3`, 3600, 9000))?.videos ?? [];
  // Topics with keywords only list videos whose title is really about the topic, so off-topic results never appear.
  const hit = (v: Vid) => { const x = v.title.toLowerCase(); return t.kw!.some((k) => x.includes(k)); };
  return (t.kw ? all.filter(hit) : all).slice(0, 40);
};

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const t = topicBySlug((await params).topic);
  if (!t) return { title: "Not found", robots: { index: false } };
  const thin = !t.path && (await topicFeed(t)).length < 8; // pages with written guides always stay indexable
  return {
    ...(thin ? { robots: { index: false, follow: true } } : {}),
    title: t.title,
    description: t.desc ?? TOPIC_DESC[t.slug] ?? t.intro.slice(0, 155),
    alternates: { canonical: `/topics/${t.slug}` },
    openGraph: { type: "website", siteName: "GeeksTube", url: `${SITE}/topics/${t.slug}`, title: t.title, description: t.desc ?? TOPIC_DESC[t.slug] ?? t.intro.slice(0, 155) },
    twitter: { card: "summary_large_image", title: t.title, description: t.desc ?? TOPIC_DESC[t.slug] ?? t.intro.slice(0, 155) },
  };
}

function len(sec: number) {
  const h = Math.floor(sec / 3600), m = Math.round((sec % 3600) / 60);
  return h ? `${h} h ${m} min` : `${m} min`;
}

export default async function TopicPage({ params }: Props) {
  const t = topicBySlug((await params).topic);
  if (!t) notFound();
  const vids = await topicFeed(t);
  const roadsAll = await Promise.all((t.roads ?? []).map((s) => apiServer<{ slug: string; title: string; description: string; steps: unknown[] }>(`/api/roadmaps/${encodeURIComponent(s)}`, 3600, 6000)));
  const roads = roadsAll.filter((r): r is { slug: string; title: string; description: string; steps: unknown[] } => !!r);
  const courses = vids.filter((v) => v.course);
  const singles = vids.filter((v) => !v.course);
  const ld = {
    "@context": "https://schema.org",
    "@graph": [
      { "@type": "FAQPage", mainEntity: t.faq.map(([q, a]) => ({ "@type": "Question", name: q, acceptedAnswer: { "@type": "Answer", text: a } })) },
      { "@type": "BreadcrumbList", itemListElement: [
        { "@type": "ListItem", position: 1, name: "Home", item: SITE },
        { "@type": "ListItem", position: 2, name: "Learn", item: `${SITE}/topics` },
        { "@type": "ListItem", position: 3, name: t.name, item: `${SITE}/topics/${t.slug}` },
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
  const labs = Object.entries(LAB_TOPICS).filter(([, l]) => l.more.some(([href]) => href === `/topics/${t.slug}`));
  return (
    <article style={{ maxWidth: 860, margin: "0 auto", padding: "16px 0" }}>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(ld) }} />
      <nav aria-label="Breadcrumb" className="sub small"><Link href="/">Home</Link> / <Link href="/topics">Learn</Link> / {t.name}</nav>
      <h1>{t.h1}</h1>
      <p>{t.intro}</p>
      {t.path && (<><h2>What to learn, in order</h2><ol>{t.path.map(([h, d]) => (<li key={h}><b>{h}</b>: {d}</li>))}</ol></>)}
      {t.cmds && (<><h2>Commands worth knowing first</h2><ul>{t.cmds.map(([c, d]) => (<li key={c}><code>{c}</code>: {d}</li>))}</ul></>)}
      {courses.length > 0 && (<><h2>Full {t.name} courses</h2>{list(courses)}</>)}
      {singles.length > 0 && (<><h2>Top {t.name} videos and tutorials</h2>{list(singles)}</>)}
      {vids.length === 0 && <p>Videos are loading. Please refresh in a moment.</p>}
      {roads.length > 0 && (
        <>
          <h2>Follow a roadmap</h2>
          <ul>
            {roads.map((r) => (
              <li key={r.slug}><Link href={`/roadmaps/${encodeURIComponent(r.slug)}`}>{r.title}</Link>: {r.description} <small>{r.steps.length} steps</small></li>
            ))}
          </ul>
        </>
      )}
      {labs.length > 0 && (<><h2>Practise by watching code run</h2><p>The Visual Lab shows real programs one line at a time, with a picture of the data.</p><ul>{labs.map(([cat, l]) => (<li key={cat}><Link href={`/lab/topic/${l.slug}`}>{l.h1}</Link></li>))}</ul></>)}
      <p className="sub small">Ordered by level, then by views, likes and course quality. <Link href="/how-we-choose">How videos are chosen</Link> · <Link href="/about">About the author</Link></p>
      <h2>Frequently asked questions</h2>
      {t.faq.map(([q, a]) => (<div key={q}><h3>{q}</h3><p>{a}</p></div>))}
      <h2>More topics</h2>
      <p>{TOPICS.filter((x) => x.slug !== t.slug).map((x, i) => (<span key={x.slug}>{i ? " · " : ""}<Link href={`/topics/${x.slug}`}>{x.name}</Link></span>))}</p>
    </article>
  );
}
