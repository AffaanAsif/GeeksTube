import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = {
  title: "Free programming videos: common questions",
  description: "Is GeeksTube free, do you need an account, how are programming videos chosen and can quizzes be wrong? Short answers about GeeksTube.",
  alternates: { canonical: "/faq" },
};

const FAQ: [string, string][] = [
  ["What is GeeksTube?", "GeeksTube is a free learning site with programming videos and full courses that developers recommend, organised by level, with step-by-step roadmaps and a practice terminal."],
  ["Is GeeksTube free?", "Yes. It is free to use and may show Google AdSense ads, which help cover hosting costs."],
  ["Do I need an account?", "No account is required."],
  ["How are videos chosen?", "Recommendations from public places such as Hacker News, Stack Exchange and developer forums count in favour of a video, along with whether it matches the topic, its source, and its views and likes. The method cannot judge teaching quality."],
  ["Does GeeksTube host the videos?", "No. Videos play in YouTube's own player and belong to their creators. GeeksTube is not affiliated with YouTube."],
  ["Does the practice terminal send my code anywhere?", "The practice terminal runs in your browser, on your device, and your code is cut off from the network."],
  ["Can the quizzes and roadmaps be wrong?", "Quizzes and custom roadmaps are written by AI and can contain mistakes. Check important facts against the video or the official documentation."],
];

export default function Faq() {
  const ld = {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: FAQ.map(([q, a]) => ({ "@type": "Question", name: q, acceptedAnswer: { "@type": "Answer", text: a } })),
  };
  return (
    <article className="doc">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(ld) }} />
      <h1>Common questions about GeeksTube</h1>
      {FAQ.map(([q, a]) => (
        <section key={q}>
          <h2>{q}</h2>
          <p>{a}</p>
        </section>
      ))}
      <p><Link href="/how-we-choose">How videos are chosen</Link> · <Link href="/courses">Free courses</Link> · <Link href="/roadmaps">Roadmaps</Link></p>
    </article>
  );
}
