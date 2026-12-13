import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import LessonView from "@/components/lab/LessonView";
import { LESSONS, lessonBySlug } from "@/lib/lab";
import { SITE } from "@/lib/server";
import "../../lab.css";

type Props = { params: Promise<{ slug: string }> };

export function generateStaticParams() {
  return LESSONS.map((l) => ({ slug: l.slug }));
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const l = lessonBySlug((await params).slug);
  if (!l) return { title: "Not found", robots: { index: false } };
  return {
    title: `${l.title} (visual lesson)`,
    description: l.blurb,
    alternates: { canonical: `/lab/${l.slug}` },
    openGraph: { type: "website", url: `${SITE}/lab/${l.slug}`, title: l.title, description: l.blurb },
  };
}

export default async function LessonPage({ params }: Props) {
  const slug = (await params).slug;
  const l = lessonBySlug(slug);
  if (!l) notFound();
  return (
    <div className="lab">
      <nav className="lab-crumb" aria-label="Breadcrumb"><Link href="/lab">Visual Lab</Link> › {l.category}</nav>
      <h1 className="page-title">{l.short}</h1>
      <p className="sub">{l.level} · {l.blurb}</p>
      <LessonView slug={slug} />
    </div>
  );
}
