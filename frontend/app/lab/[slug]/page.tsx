import { readFile } from "fs/promises";
import path from "path";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import PhoneNote from "@/components/PhoneNote";
import LessonPlayer, { type CppCode } from "@/components/lab/LessonPlayer";
import { ALL_SLUGS, getLab, neighbours, related } from "@/lib/labdata";
import { LAB_TOPICS, lessonTitle } from "@/lib/labtopics";
import { SITE } from "@/lib/server";
import "../../lesson.css";

type Props = { params: Promise<{ slug: string }> };

export const dynamicParams = false;
export function generateStaticParams() {
  return ALL_SLUGS.map((slug) => ({ slug }));
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const slug = (await params).slug;
  const lab = await getLab(slug);
  if (!lab) return { title: "Not found", robots: { index: false } };
  const title = lessonTitle(lab);
  const description = `${lab.desc} See the full code and all ${lab.f.length} steps, with a picture of the data.`;
  return { title, description, alternates: { canonical: `/lab/${slug}` }, openGraph: { type: "website", url: `${SITE}/lab/${slug}`, title, description } };
}

// Lessons that also come in C++ (made by tools/lab/cpp.py).
async function cppCode(slug: string): Promise<CppCode | null> {
  try {
    return JSON.parse(await readFile(path.join(process.cwd(), "data/labcpp", `${slug}.json`), "utf8"));
  } catch {
    return null;
  }
}

export default async function LessonPage({ params }: Props) {
  const slug = (await params).slug;
  const l = await getLab(slug);
  if (!l) notFound();
  const { next } = neighbours(slug);
  const cpp = await cppCode(slug);
  const topic = LAB_TOPICS[l.cat];
  const near = related(l.n, 6);
  const crumbs = [["Home", SITE], ["Visual Lab", `${SITE}/lab`], ...(topic ? [[l.cat, `${SITE}/lab/topic/${topic.slug}`]] : []), [l.title, `${SITE}/lab/${slug}`]];
  const ld = { "@context": "https://schema.org", "@graph": [
    { "@type": "BreadcrumbList", itemListElement: crumbs.map(([name, item], i) => ({ "@type": "ListItem", position: i + 1, name, item })) },
    { "@type": "LearningResource", name: l.title, description: l.desc, url: `${SITE}/lab/${slug}`,
    learningResourceType: "Interactive lesson", isAccessibleForFree: true, inLanguage: "en", about: l.cat, provider: { "@type": "Organization", name: "GeeksTube", url: SITE } },
  ] };
  return (
    <div className="lp-page">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(ld).replace(/</g, "\\u003c") }} />
      <header className="lp-head">
        <Link href={topic ? `/lab/topic/${topic.slug}` : "/lab"} className="lp-back" aria-label="Back to the lessons">←</Link>
        <h1>{l.title}</h1>
        {next && <Link href={`/lab/${next.slug}`} className="lp-next">Next →</Link>}
      </header>
      <div className="no-phone"><LessonPlayer key={slug} lesson={l} cpp={cpp} /></div>
      <div className="phone-only lp-phone"><PhoneNote what="This lesson" back={["/lab", "See all lessons"]} /></div>
      <details className="lp-words">
        <summary><h2>Read all {l.f.length} steps of {l.title} in words</h2></summary>
        <p>{l.desc} {l.idea}</p>
        <ol>{l.f.map((f, i) => <li key={i}><span>Line {f.l}</span> {f.m}</li>)}</ol>
      </details>
      {near.length > 0 && topic && (
        <section className="lp-near">
          <h2>More on {topic.name}</h2>
          <ul>{near.map((r) => <li key={r.slug}><Link href={`/lab/${r.slug}`} prefetch={false}>{r.title}</Link></li>)}</ul>
          <p>{topic.more.map(([href, name]) => <Link key={href} href={href}>{name}</Link>)}</p>
        </section>
      )}
    </div>
  );
}
