import type { Metadata } from "next";
import { REPO, UPDATED } from "@/lib/site";

export const metadata: Metadata = {
  title: "Changelog",
  description: "What changed on GeeksTube and when.",
  alternates: { canonical: "/changelog" },
};

const LOG: [string, string, string][] = [
  ["December 2026", "Trust pages", "Added About, credits and takedowns, how videos are chosen, privacy, terms, this changelog, a footer and a feedback button."],
  ["December 2026", "Notes at a moment", "Timestamp notes on the watch page: add a note at the current time and click it to jump back."],
  ["December 2026", "Practice terminal", "A new Studio layout with tasks, a Reset button, theme-aware colours, and a lockdown that blocks all network access."],
  ["December 2026", "Roadmaps", "Fixed an oversized icon on the roadmaps page on phones and tablets."],
];

export default function Changelog() {
  return (
    <article className="doc">
      <h1>Changelog</h1>
      <p className="lead">The notable changes, newest first. The full history is on <a href={`${REPO}/commits/main`} target="_blank" rel="noopener noreferrer">GitHub</a>.</p>
      <ul className="log">
        {LOG.map(([d, t, x]) => (
          <li key={t}><b>{t}</b><span className="meta">{d}</span><span>{x}</span></li>
        ))}
      </ul>
      <p className="meta">Last updated {UPDATED}.</p>
    </article>
  );
}
