"use client";

import Link from "next/link";
import { useState } from "react";
import FeedGrid, { type FeedMeta } from "@/components/FeedGrid";

export default function HomePage() {
  const [meta, setMeta] = useState<FeedMeta | null>(null);

  return (
    <>
      {meta && meta.categories.length > 0 && (
        <div className="chips sticky" aria-label="Categories">
          <Link href="/" className="chip on">All</Link>
          {meta.categories.slice(0, 12).map((c) => (
            <Link key={c.name} href={`/browse?cat=${encodeURIComponent(c.name)}`} className="chip">{c.name}</Link>
          ))}
        </div>
      )}
      {meta?.note && <div className="notice">{meta.note}</div>}
      {meta?.demo && !meta.note && (
        <div className="notice">
          Sample data. Remove DEMO_MODE=1 from backend/.env and restart the backend to load real videos.
        </div>
      )}
      <FeedGrid onMeta={setMeta} emptyHint="The feed is still loading from Hacker News. Try again in a minute." />
    </>
  );
}
