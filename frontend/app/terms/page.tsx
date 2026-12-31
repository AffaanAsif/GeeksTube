import type { Metadata } from "next";
import Link from "next/link";
import { CONTACT_EMAIL, UPDATED } from "@/lib/site";

export const metadata: Metadata = {
  title: "Terms of use",
  description: "Simple terms for using GeeksTube.",
  alternates: { canonical: "/terms" },
};

export default function Terms() {
  return (
    <article className="doc">
      <h1>Terms of use</h1>
      <p className="lead">GeeksTube is a free project. By using it you agree to the points below.</p>
      <ul>
        <li><b>Free and as is.</b> The site is provided without warranty. It can change, break or go offline.</li>
        <li><b>Third-party content.</b> Videos and other material belong to their owners and are subject to their platform&apos;s terms. See <Link href="/sources">credits and takedowns</Link>.</li>
        <li><b>Practice terminal.</b> Use it only to learn. Do not try to attack, scan or break into anything, or to get around its limits.</li>
        <li><b>Do not abuse the service.</b> No automated scraping at scale, and no attempts to overload or break it.</li>
        <li><b>No professional advice.</b> Learning material is for education. Check important decisions yourself.</li>
        <li><b>Open-source code.</b> The source code is on GitHub under the GNU AGPL-3.0 license, which says how you may use, change and share it. Videos and other people’s content are not covered by it.</li>
      </ul>
      <p>Questions: <a href={`mailto:${CONTACT_EMAIL}`}>{CONTACT_EMAIL}</a>. These terms can be updated; the date below shows the latest version.</p>
      <p className="meta">Last updated {UPDATED}.</p>
    </article>
  );
}
