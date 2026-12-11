"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useEffect, useState } from "react";
import { GridSkeleton } from "@/components/VideoCard";
import { getFeed } from "@/lib/api";
import type { FeedResponse } from "@/lib/types";

const TABS = [
  { key: "recent", label: "Recently recommended" },
  { key: "longs", label: "Longs" },
  { key: "gems", label: "Hidden gems" },
  { key: "all", label: "All videos" },
];

function link(cat: string, sub: string, mode: string) {
  const p = new URLSearchParams({ cat });
  if (sub) p.set("sub", sub);
  if (mode && mode !== "all") p.set("mode", mode);
  return `/browse?${p.toString()}`;
}

export default function CategoriesPage() {
  const sp = useSearchParams();
  const mode = sp.get("mode") || "recent";
  const [data, setData] = useState<FeedResponse | null>(null);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => {
    setData(null);
    setError(null);
    getFeed({ limit: 1, mode: mode === "recent" ? "" : mode }).then(setData).catch((e: Error) => setError(e.message));
  }, [mode]);

  return (
    <>
      <h1 className="page-title">Categories</h1>
      <div className="chips" aria-label="Show">
        {TABS.map((t) => (
          <Link key={t.key} href={`/categories?mode=${t.key}`} className={`chip${t.key === mode ? " on" : ""}`}>{t.label}</Link>
        ))}
      </div>
      {error && <div className="empty"><h2>Could not load this list</h2><p>Please try again in a few seconds.</p></div>}
      {!data && !error && <GridSkeleton n={6} />}
      {data && data.tree.length === 0 && <div className="empty"><h2>No videos here yet</h2><p>New ones arrive every few hours.</p></div>}
      <div className="cat-grid">
        {data?.tree.map((c) => (
          <section key={c.name} className="cat-card">
            <header>
              <h2><Link href={link(c.name, "", mode)}>{c.name}</Link></h2>
              <span>{c.count.toLocaleString()}</span>
            </header>
            <ul>
              {c.subs.map((s) => (
                <li key={s.name}>
                  <Link href={link(c.name, s.name, mode)}><span>{s.name}</span><span>{s.count.toLocaleString()}</span></Link>
                </li>
              ))}
            </ul>
          </section>
        ))}
      </div>
    </>
  );
}
