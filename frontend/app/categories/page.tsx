"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { GridSkeleton } from "@/components/VideoCard";
import { getFeed } from "@/lib/api";
import type { FeedResponse } from "@/lib/types";

export default function CategoriesPage() {
  const [data, setData] = useState<FeedResponse | null>(null);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => {
    getFeed({ limit: 150 }).then(setData).catch((e: Error) => setError(e.message));
  }, []);

  if (error) return <div className="empty"><h2>Can&apos;t reach the server</h2><p className="error">{error}</p></div>;
  if (!data) return <GridSkeleton n={6} />;
  return (
    <>
      <div className="section-head"><h2>Categories</h2><span>Sorted by how many videos each has</span></div>
      <div className="qgrid">
        {data.categories.map((c) => (
          <Link key={c.name} href={`/browse?cat=${encodeURIComponent(c.name)}`} className="qcard">
            <b>{c.name}</b>
            <span className="sub small">{c.count} videos</span>
          </Link>
        ))}
      </div>
      {data.categories.length === 0 && <div className="empty"><h2>No categories yet</h2></div>}
    </>
  );
}
