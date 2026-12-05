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

function href(cat: string, sub: string, dur: string, mode: string) {
  const p = new URLSearchParams();
  if (cat) p.set("cat", cat);
  if (sub) p.set("sub", sub);
  if (dur) p.set("dur", dur);
  if (mode) p.set("mode", mode);
  const s = p.toString();
  return s ? `/browse?${s}` : "/browse";
}

const MODE_LABEL: Record<string, string> = { recent: "Recently recommended", longs: "Longs", gems: "Hidden gems", all: "All videos" };

export default function BrowsePage() {
  const sp = useSearchParams();
  const cat = sp.get("cat") ?? "";
  const sub = sp.get("sub") ?? "";
  const dur = sp.get("dur") ?? "";
  const mode = sp.get("mode") ?? "";
  const [meta, setMeta] = useState<FeedMeta | null>(null);
  const [categories, setCategories] = useState<FeedMeta["categories"]>([]);

  useEffect(() => {
    getFeed({ limit: 1 }).then((r) => setCategories(r.categories)).catch(() => undefined);
  }, []);

  return (
    <>
      <h1 className="page-title">{sub || cat || MODE_LABEL[mode] || "All videos"}</h1>
      <p className="sub" style={{ margin: "-8px 0 14px" }}>
        {sub && cat ? <>In <Link href={href(cat, "", dur, mode)} className="evidence">{cat}</Link> · </> : null}
        {meta ? `${meta.total.toLocaleString()} videos` : ""}{mode && MODE_LABEL[mode] ? ` · ${MODE_LABEL[mode]}` : ""}
      </p>
      <div className="chips" aria-label="Length">
        {DURATIONS.map((d) => (
          <Link key={d.key} href={href(cat, sub, d.key, mode)} className={`chip${d.key === dur ? " on" : ""}`}>{d.label}</Link>
        ))}
      </div>
      {categories.length > 0 && (
        <div className="chips" aria-label="Category">
          <Link href={href("", "", dur, mode)} className={`chip${!cat ? " on" : ""}`}>All topics</Link>
          {categories.map((c) => (
            <Link key={c.name} href={href(c.name, "", dur, mode)} className={`chip${c.name === cat ? " on" : ""}`}>{c.name}</Link>
          ))}
        </div>
      )}
      {meta?.note && <div className="notice">{meta.note}</div>}
      {meta?.demo && !meta.note && <div className="notice">Sample data only.</div>}
      <FeedGrid
        cat={cat}
        sub={sub}
        mode={mode === "all" ? "" : mode}
        dur={dur}
        onMeta={setMeta}
        emptyHint={`${dur ? "Video lengths need a YouTube API key on the backend. " : ""}Try another topic or length.`}
      />
    </>
  );
}
