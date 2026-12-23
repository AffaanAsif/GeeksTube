import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import LessonPlayer from "@/components/lab/LessonPlayer";
import LessonView from "@/components/lab/LessonView";
import { LESSONS, lessonBySlug } from "@/lib/lab";
import { LAB_SLUGS, getLab, neighbours } from "@/lib/labdata";
import { SITE } from "@/lib/server";
import "../../lab.css";
import "../../lesson.css";

type Props = { params: Promise<{ slug: string }> };

export const dynamicParams = false;
export function generateStaticParams() {
  return [...LESSONS.map((l) => l.slug), ...LAB_SLUGS].map((slug) => ({ slug }));
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const slug = (await params).slug;
  const own = lessonBySlug(slug), lab = own ? null : await getLab(slug);
  if (!own && !lab) return { title: "Not found", robots: { index: false } };
  const title = own ? `${own.title} (visual lesson)` : `${lab!.title}, step by step`;
  const description = own ? own.blurb : `${lab!.desc} Watch the code run one line at a time in ${lab!.f.length} steps.`;
  return { title, description, alternates: { canonical: `/lab/${slug}` }, openGraph: { type: "website", url: `${SITE}/lab/${slug}`, title, description } };
}

export default async function LessonPage({ params }: Props) {
  const slug = (await params).slug;
  const own = lessonBySlug(slug);
  if (own) {
    return (
      <div className="lab">
        <nav className="lab-crumb" aria-label="Breadcrumb"><Link href="/lab">Visual Lab</Link> › {own.category}</nav>
        <h1 className="page-title">{own.short}</h1>
        <p className="sub">{own.level} · {own.blurb}</p>
        <LessonView slug={slug} />
      </div>
    );
  }
  const l = await getLab(slug);
  if (!l) notFound();
  const { prev, next } = neighbours(slug);
  const ld = {
    "@context": "https://schema.org", "@type": "LearningResource", name: l.title, description: l.desc, url: `${SITE}/lab/${slug}`,
    learningResourceType: "Interactive lesson", isAccessibleForFree: true, inLanguage: "en", about: l.cat, provider: { "@type": "Organization", name: "GeeksTube", url: SITE },
  };
  return (
    <div className="lp-page">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(ld).replace(/</g, "\\u003c") }} />
      <header className="lp-head">
        <Link href="/lab#index" className="lp-back">← All problems</Link>
        <h1><span>{String(l.n).padStart(3, "0")}</span>{l.title}</h1>
        <p>{l.desc}</p>
      </header>
      <LessonPlayer key={slug} lesson={l} prev={prev} next={next} />
    </div>
  );
}
