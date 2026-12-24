import Link from "next/link";
import { REPO } from "@/lib/site";

export default function SiteFooter() {
  return (
    <>
      <footer className="sitefoot">
        <nav aria-label="Learn">
          <Link href="/categories">Topics</Link>
          <Link href="/library">All videos</Link>
          <Link href="/topics/linux">Learn Linux</Link>
          <Link href="/topics/python">Learn Python</Link>
          <Link href="/courses">Free courses</Link>
          <Link href="/lab">Visual Lab</Link>
          <Link href="/roadmaps">Roadmaps</Link>
          <Link href="/quiz">Quizzes</Link>
          <Link href="/problems">Solve a problem</Link>
        </nav>
        <nav aria-label="About GeeksTube">
          <Link href="/about">About</Link>
          <Link href="/faq">FAQ</Link>
          <Link href="/how-we-choose">How we choose</Link>
          <Link href="/sources">Credits and takedowns</Link>
          <Link href="/privacy">Privacy</Link>
          <Link href="/terms">Terms</Link>
          <Link href="/changelog">Changelog</Link>
          <a href={REPO} target="_blank" rel="noopener noreferrer">GitHub</a>
          <Link href="/contact">Contact</Link>
        </nav>
        <p>
          GeeksTube is a free, independent project with public source code. Videos belong to their creators and play in
          YouTube&apos;s own player. Not affiliated with YouTube.
        </p>
      </footer>
    </>
  );
}
