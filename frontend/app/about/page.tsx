import type { Metadata } from "next";
import Link from "next/link";
import { AUTHOR, CONTACT_EMAIL, GITHUB_PROFILE, REPO, UPDATED } from "@/lib/site";

export const metadata: Metadata = {
  title: "About GeeksTube and its founder",
  description: "GeeksTube is a free learning site with public source code built by Muhammad Affaan Asif in Lahore. Read why it exists, how videos are chosen and how to contact him.",
  alternates: { canonical: "/about" },
};

export default function About() {
  return (
    <article className="doc">
      <h1>About GeeksTube</h1>
      <p className="lead">A free tool built for people who are tired of searching through noise to learn tech.</p>
      <h2>Who built it</h2>
      <p>
        I am {AUTHOR}, a developer in Lahore, Pakistan. I built GeeksTube myself, on my own time, with no funding and no team.
        You can see my other work on my <a href="https://affaanasif.vercel.app" target="_blank" rel="noopener noreferrer">portfolio</a> and on{" "}
        <a href="https://www.linkedin.com/in/muhammad-affaan-asif-994485258/" target="_blank" rel="noopener noreferrer">LinkedIn</a>.
      </p>
      <h2>Why I built it</h2>
      <p>
        Learning to code on YouTube means a lot of searching. There are thousands of videos for every topic, and it is hard to
        tell which ones really teach the thing you are stuck on. I wanted one place that finds good free videos and courses,
        puts them in a sensible order, and lets you practise right next to the video.
      </p>
      <h2>What it does today</h2>
      <ul>
        <li>Finds free videos and full courses for tech topics and groups them by level.</li>
        <li>Offers step-by-step <Link href="/roadmaps">roadmaps</Link> and lets you take notes at exact moments in a video.</li>
        <li>Has a practice terminal in the browser that runs on your device and never connects to anything.</li>
        <li>Takes a problem you describe and finds videos that people in public threads said fixed it (see <Link href="/how-it-works">how it works</Link>).</li>
      </ul>
      <h2>How the site is made</h2>
      <p>
        Quizzes and custom roadmaps are written by AI, so they can contain mistakes. Check important facts against the video or the
        official documentation. The site may show Google AdSense ads, which help cover hosting costs.
      </p>
      <h2>What it does not do</h2>
      <p>
        GeeksTube does not host or copy videos. Every video plays in YouTube&apos;s own player and belongs to its creator.
        See <Link href="/sources">credits and takedowns</Link> and <Link href="/how-we-choose">how videos are chosen</Link>.
      </p>
      <h2>Source code</h2>
      <p>
        The code is public: <a href={REPO} target="_blank" rel="noopener noreferrer">github.com/AffaanAsif/GeeksTube</a>.
        You can read it, report a problem or suggest a change. The <Link href="/changelog">changelog</Link> lists what changed and when.
      </p>
      <h2>Contact</h2>
      <p>
        Email <a href={`mailto:${CONTACT_EMAIL}`}>{CONTACT_EMAIL}</a> or find me on <a href={GITHUB_PROFILE} target="_blank" rel="noopener noreferrer">GitHub</a>.
        Feedback is welcome, and every message is read by me.
      </p>
      <p className="meta">Last updated {UPDATED}.</p>
    </article>
  );
}
