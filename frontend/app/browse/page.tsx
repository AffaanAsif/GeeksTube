"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useEffect, useState } from "react";
import FeedGrid, { type FeedMeta } from "@/components/FeedGrid";
import { getFeed } from "@/lib/api";

const DURATIONS = [
  { key: "", label: "Any length" },
  { key: "short", label: "Under 10 min" },
  { key: "medium", label: "10 to 30 min" },
  { key: "long", label: "30 to 60 min" },
  { key: "xlong", label: "Longs (1 hour+)" },
];

function href(cat: string, dur: string) {
  const p = new URLSearchParams();
  if (cat) p.set("cat", cat);
  if (dur) p.set("dur", dur);
  const s = p.toString();
  return s ? `/browse?${s}` : "/browse";
}

export default function BrowsePage() {
  const sp = useSearchParams();
  const cat = sp.get("cat") ?? "";
  const dur = sp.get("dur") ?? "";
  const [meta, setMeta] = useState<FeedMeta | null>(null);
  const [categories, setCategories] = useState<FeedMeta["categories"]>([]);

  function onMeta(m: FeedMeta) {
    setMeta(m);
    if (!cat && !dur) setCategories(m.categories);
  }
  useEffect(() => {
    // The topic chips always list every topic, even while one is selected
    getFeed({ limit: 1 }).then((r) => setCategories(r.categories)).catch(() => undefined);
  }, []);

  return (
    <>
      <div className="section-head">
        <h2>Browse all videos</h2>
        <span>{meta ? `${meta.total} videos` : ""}</span>
      </div>
      <div className="chips" aria-label="Length">
        {DURATIONS.map((d) => (
          <Link key={d.key} href={href(cat, d.key)} className={`chip${d.key === dur ? " on" : ""}`}>{d.label}</Link>
        ))}
      </div>
      {categories.length > 0 && (
        <div className="chips" aria-label="Category">
          <Link href={href("", dur)} className={`chip${!cat ? " on" : ""}`}>All topics</Link>
          {categories.map((c) => (
            <Link key={c.name} href={href(c.name, dur)} className={`chip${c.name === cat ? " on" : ""}`}>{c.name}</Link>
          ))}
        </div>
      )}
      {meta?.note && <div className="notice">{meta.note}</div>}
      {meta?.demo && !meta.note && <div className="notice">Sample data only.</div>}
      <FeedGrid
        cat={cat}
        dur={dur}
        onMeta={onMeta}
        emptyHint={`${dur ? "Video lengths need a YouTube API key on the backend. " : ""}Try another topic or length.`}
      />
    </>
  );
}
