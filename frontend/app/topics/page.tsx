import type { Metadata } from "next";
import Link from "next/link";
import { TOPICS } from "@/lib/topics";

export const metadata: Metadata = {
  title: "Learn programming and tech topics for free",
  description: "Choose a topic such as Python, web development, machine learning, cybersecurity or Linux and find free full courses and videos, ordered beginner first.",
  alternates: { canonical: "/topics" },
};

export default function LearnIndex() {
  return (
    <article style={{ maxWidth: 860, margin: "0 auto", padding: "16px 0" }}>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify({
            "@context": "https://schema.org",
            "@type": "ItemList",
            name: "Free programming topics on GeeksTube",
            itemListElement: TOPICS.map((t, i) => ({ "@type": "ListItem", position: i + 1, name: t.h1, url: `https://www.geekstube.tech/topics/${t.slug}` })),
          }),
        }}
      />
      <h1>Learn programming and tech topics for free</h1>
      <p>Choose a topic. Each page lists free full courses and videos for that topic, ordered by level and then by views, likes and course quality. See <Link href="/how-we-choose">how videos are chosen</Link>.</p>
      <ul>
        {TOPICS.map((t) => (
          <li key={t.slug}><Link href={`/topics/${t.slug}`}><b>{t.h1}</b></Link><br /><small>{t.intro.split(". ")[0]}.</small></li>
        ))}
      </ul>
    </article>
  );
}
