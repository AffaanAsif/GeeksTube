import Link from "next/link";
import { CONTACT_EMAIL, REPO, feedbackMail } from "@/lib/site";

export default function SiteFooter() {
  return (
    <>
      <footer className="sitefoot">
        <nav aria-label="About GeeksTube">
          <Link href="/about">About</Link>
          <Link href="/how-we-choose">How we choose</Link>
          <Link href="/sources">Credits and takedowns</Link>
          <Link href="/privacy">Privacy</Link>
          <Link href="/terms">Terms</Link>
          <Link href="/changelog">Changelog</Link>
          <a href={REPO} target="_blank" rel="noopener noreferrer">GitHub</a>
          <a href={`mailto:${CONTACT_EMAIL}`}>Contact</a>
        </nav>
        <p>
          GeeksTube is a free, independent, open-source project. Videos belong to their creators and play in
          YouTube&apos;s own player. Not affiliated with YouTube.
        </p>
      </footer>
      <a className="fb-btn" href={feedbackMail()} aria-label="Send feedback">Feedback</a>
    </>
  );
}
