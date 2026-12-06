import type { Metadata } from "next";
import Link from "next/link";
import { TOPICS } from "@/lib/topics";

export const metadata: Metadata = {
  title: "Free Courses to Learn Programming, AI, Web Development and More",
  description: "Pick a topic and start learning for free: Python, web development, JavaScript, machine learning, cybersecurity, Linux, C and C++, Rust, Go and game development.",
  alternates: { canonical: "/learn" },
};

export default function LearnIndex() {
  return (
    <article style={{ maxWidth: 860, margin: "0 auto", padding: "16px 0" }}>
      <h1>Learn anything in tech, for free</h1>
      <p>Choose a topic. Each page lists the best free full courses and videos for it, ranked by views, likes and course quality.</p>
      <ul>
        {TOPICS.map((t) => (
          <li key={t.slug}><Link href={`/learn/${t.slug}`}><b>{t.h1}</b></Link></li>
        ))}
      </ul>
    </article>
  );
}
