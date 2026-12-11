import type { Metadata } from "next";
import Link from "next/link";
import { UPDATED } from "@/lib/site";

export const metadata: Metadata = {
  title: "How videos are chosen",
  description: "How GeeksTube picks and orders free tech videos and courses: what counts in favour of a video, how results are ranked and what the method cannot do.",
  alternates: { canonical: "/how-we-choose" },
};

export default function HowWeChoose() {
  return (
    <article className="doc">
      <h1>How videos are chosen</h1>
      <p className="lead">A short, honest description of the method. It is not perfect, and it does not claim to find &ldquo;the best&rdquo;.</p>
      <p>The videos on the home page were recommended by real people in real discussions, on Hacker News, Stack Exchange and developer forums. Open a video to read what they said about it. Free courses and step-by-step roadmaps are listed separately.</p>
      <h2>What counts in favour of a video</h2>
      <ul>
        <li>It is on topic: the title and description match what you searched for.</li>
        <li>Learners recommend it in public places such as Hacker News, Stack Exchange and community lists.</li>
        <li>It comes from a known free-course channel, or it is a full course rather than a short clip.</li>
        <li>Its views and likes show that many people finished it and found it useful.</li>
        <li>It can be played in an embedded player.</li>
      </ul>
      <h2>How results are ordered</h2>
      <p>Full courses come first, then results sorted by level: beginner, intermediate, advanced. Inside a level, stronger signals rank higher.</p>
      <h2>What it cannot do</h2>
      <ul>
        <li>It cannot judge teaching quality. A popular video can still be a poor fit for you.</li>
        <li>New videos have fewer signals, so they can rank lower for a while.</li>
        <li>The video list is refreshed regularly but not live. A video can disappear before the next refresh. <Link href="/sources">Tell us</Link> and it is removed.</li>
      </ul>
      <h2>Roadmaps</h2>
      <p>
        Each <Link href="/roadmaps">roadmap</Link> is a written list of steps. Videos in a step come from the same method and are checked
        when the roadmap is built. Roadmaps show the date they were last updated.
      </p>
      <p>The code that does all of this is open: you can read it on GitHub from the footer.</p>
      <p className="meta">Last updated {UPDATED}.</p>
    </article>
  );
}
