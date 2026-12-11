import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { RoadmapView } from "@/components/RoadmapView";
import { apiServer, SITE } from "@/lib/server";
import type { Roadmap } from "@/lib/types";
import RoadmapLoader from "./RoadmapLoader";

type Props = { params: Promise<{ slug: string }> };

// Rendered on the server so the whole roadmap is in the HTML that search engines and AI crawlers read.
export const dynamic = "force-dynamic";

const getRoad = (slug: string) => apiServer<Roadmap>(`/api/roadmaps/${encodeURIComponent(slug)}`, 3600, 9000, { strict: true }).catch(() => undefined);

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const r = await getRoad(slug);
  const path = `/roadmaps/${encodeURIComponent(slug)}`;
  const nice = slug.replace(/-/g, " ");
  if (r === null) return { title: "Roadmap not found", robots: { index: false } };
  if (!r) return { title: `${nice} roadmap`, description: `A step-by-step ${nice} learning roadmap with free videos, reading and a final project to build.`, robots: { index: false, follow: true } };
  const title = /roadmap/i.test(r.title) ? r.title : `${r.title} roadmap`;
  const tail = ` ${r.steps.length} steps, free videos and a final project.`;
  const base = r.description.length + tail.length <= 160 ? r.description : r.description.slice(0, 160 - tail.length).replace(/\s+\S*$/, "").replace(/[,;:]$/, "") + ".";
  const desc = base + tail;
  return {
    title,
    description: desc,
    alternates: { canonical: path },
    openGraph: { type: "article", siteName: "GeeksTube", url: SITE + path, title, description: desc },
    twitter: { card: "summary_large_image", title, description: desc },
  };
}

export default async function RoadmapPage({ params }: Props) {
  const { slug } = await params;
  const r = await getRoad(slug);
  if (r === null) notFound();
  if (!r) return <RoadmapLoader slug={slug} />;
  const url = `${SITE}/roadmaps/${encodeURIComponent(slug)}`;
  const ld = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "Course", name: r.title, description: r.description, url, inLanguage: "en", isAccessibleForFree: true,
        educationalLevel: r.level, provider: { "@type": "Organization", name: "GeeksTube", url: SITE },
        hasCourseInstance: { "@type": "CourseInstance", courseMode: "online" },
        hasPart: r.steps.map((s, i) => ({ "@type": "LearningResource", position: i + 1, name: s.title, description: s.summary, learningResourceType: "roadmap step" })),
      },
      { "@type": "BreadcrumbList", itemListElement: [
        { "@type": "ListItem", position: 1, name: "Home", item: SITE },
        { "@type": "ListItem", position: 2, name: "Roadmaps", item: SITE + "/roadmaps" },
        { "@type": "ListItem", position: 3, name: r.title, item: url },
      ] },
    ],
  };
  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(ld) }} />
      <RoadmapView road={r} storageKey={slug} />
    </>
  );
}
