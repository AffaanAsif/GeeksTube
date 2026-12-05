"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { getRoadmaps } from "@/lib/api";
import type { RoadmapSummary } from "@/lib/types";

export default function RoadmapsPage() {
  const [items, setItems] = useState<RoadmapSummary[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => {
    getRoadmaps().then(setItems).catch((e: Error) => setError(e.message));
  }, []);

  if (error) return <div className="empty"><h2>Can&apos;t reach the server</h2><p className="error">{error}</p></div>;
  return (
    <>
      <div className="section-head"><h2>Learning roadmaps</h2><span>Step-by-step paths with videos, papers and free reading</span></div>
      <Link href="/roadmaps/new" className="chip on makeown">Make a roadmap for me (uses an AI model)</Link>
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
