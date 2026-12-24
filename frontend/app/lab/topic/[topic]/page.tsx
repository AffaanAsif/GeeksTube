import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { CONCEPT_CATS, CONCEPTS } from "@/lib/labconcepts";
import { LAB_INDEX } from "@/lib/labdata";
import { labTopicBySlug, LAB_TOPICS, LAB_TOPIC_SLUGS } from "@/lib/labtopics";
import { SITE } from "@/lib/server";
import "../../../labtopic.css";

type Props = { params: Promise<{ topic: string }> };

export const dynamicParams = false;
export function generateStaticParams() {
  return LAB_TOPIC_SLUGS.map((topic) => ({ topic }));
}

const lessons = (cat: string) => LAB_INDEX.filter((r) => CONCEPTS[r[0] - 1].cat === cat).map(([n, slug, desc, steps]) => ({ n, slug, desc, steps, title: CONCEPTS[n - 1].title }));

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const cat = labTopicBySlug((await params).topic);
  if (!cat) return { title: "Not found", robots: { index: false } };
  const t = LAB_TOPICS[cat], n = lessons(cat).length;
  const description = `${n} free lessons on ${t.name}. See the full code, a picture of the data, and what every line does. No sign-up needed.`;
  return { title: t.h1, description, alternates: { canonical: `/lab/topic/${t.slug}` }, openGraph: { type: "website", siteName: "GeeksTube", url: `${SITE}/lab/topic/${t.slug}`, title: t.h1, description } };
}

export default async function LabTopicPage({ params }: Props) {
  const cat = labTopicBySlug((await params).topic);
  if (!cat) notFound();
  const t = LAB_TOPICS[cat], rows = lessons(cat);
  const ld = { "@context": "https://schema.org", "@graph": [
    { "@type": "BreadcrumbList", itemListElement: [["Home", SITE], ["Visual Lab", `${SITE}/lab`], [cat, `${SITE}/lab/topic/${t.slug}`]].map(([name, item], i) => ({ "@type": "ListItem", position: i + 1, name, item })) },
    { "@type": "ItemList", name: t.h1, numberOfItems: rows.length, itemListElement: rows.map((r, i) => ({ "@type": "ListItem", position: i + 1, name: r.title, url: `${SITE}/lab/${r.slug}` })) },
  ] };
  return (
    <div className="lt">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(ld).replace(/</g, "\\u003c") }} />
      <nav className="lt-crumb" aria-label="Breadcrumb"><Link href="/lab">Visual Lab</Link> <span>/</span> {cat}</nav>
      <h1>{t.h1}</h1>
      <p className="lt-lead">{t.intro}</p>
      <ol className="lt-list">
        {rows.map((r) => (
          <li key={r.slug}><Link href={`/lab/${r.slug}`} prefetch={false}><h2>{r.title}</h2><p>{r.desc}</p><small>{r.steps} steps</small></Link></li>
        ))}
      </ol>
      <section>
        <h2>Watch videos on this</h2>
        <p className="lt-links">{t.more.map(([href, name]) => <Link key={href} href={href}>{name}</Link>)}</p>
      </section>
      <section>
        <h2>Other topics</h2>
        <p className="lt-links">{CONCEPT_CATS.filter((c) => c !== cat).map((c) => <Link key={c} href={`/lab/topic/${LAB_TOPICS[c].slug}`} prefetch={false}>{c}</Link>)}</p>
      </section>
    </div>
  );
}
