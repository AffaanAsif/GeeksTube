"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { getRoadmaps } from "@/lib/api";
import type { RoadmapSummary } from "@/lib/types";

export default function RoadmapsClient({ initial }: { initial?: RoadmapSummary[] | null }) {
  const [items, setItems] = useState<RoadmapSummary[] | null>(initial ?? null);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => {
    if (initial) return;
    getRoadmaps().then(setItems).catch((e: Error) => setError(e.message));
  }, [initial]);

  if (error) return <div className="empty"><h2>Could not load this list</h2><p>Please try again in a few seconds.</p></div>;
  return (
    <>
      <div className="section-head"><h1>Learning roadmaps</h1><span>Step-by-step paths with videos, papers and free reading</span></div>
      <div className="road-top">
        <Link href="/roadmaps/new" className="cta">
          <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M12 2l1.9 5.6L19.5 9.5l-5.6 1.9L12 17l-1.9-5.6L4.5 9.5l5.6-1.9L12 2zm7 12l.9 2.6 2.6.9-2.6.9L19 21l-.9-2.6-2.6-.9 2.6-.9L19 14z"/></svg>
          Make a roadmap for me
          <span className="arrow" aria-hidden="true">→</span>
        </Link>
        <span className="sub small">Tell us your goal, level and hours. AI writes the plan.</span>
      </div>
      <div className="qgrid">
        {(items ?? []).map((r) => (
          <Link key={r.slug} href={`/roadmaps/${r.slug}`} className="qcard">
            <b>{r.title}</b>
            <span className="sub">{r.description}</span>
            <span className="sub small">{r.steps} steps · about {r.hours} hours · {r.labs} labs · {r.level}</span>
          </Link>
        ))}
      </div>
    </>
  );
}
