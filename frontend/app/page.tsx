"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { getFeed } from "@/lib/api";
import type { FeedResponse, FeedVideo } from "@/lib/types";
import VideoCard, { GridSkeleton } from "@/components/VideoCard";

const SHOWN = 6;

function group(videos: FeedVideo[]) {
  const lvl = (v: FeedVideo) => (v.level || "").toLowerCase();
  const courses = videos.filter((v) => v.course);
  const rest = videos.filter((v) => !v.course);
  return [
    { key: "beginner", title: "Beginner", sub: "Start here", items: rest.filter((v) => lvl(v) === "beginner") },
    { key: "intermediate", title: "Intermediate", sub: "Once the basics feel easy", items: rest.filter((v) => ["intermediate", "advanced"].includes(lvl(v))) },
    { key: "courses", title: "Full courses", sub: "When you want the whole path", items: courses },
    { key: "picked", title: "Picked by developers", sub: "Recommended in public threads", items: rest.filter((v) => !["beginner", "intermediate", "advanced"].includes(lvl(v))) },
  ].filter((g) => g.items.length > 0);
}

export default function HomePage() {
  const [cat, setCat] = useState("");
  const [data, setData] = useState<FeedResponse | null>(null);
  const [cats, setCats] = useState<FeedResponse["categories"]>([]);
  const [error, setError] = useState<string | null>(null);
  const [open, setOpen] = useState<Record<string, boolean>>({});
  const [tick, setTick] = useState(0);

  // Pick up new videos by itself: reload the page's videos every 10 minutes while the tab is in view
  useEffect(() => {
    const id = setInterval(() => { if (document.visibilityState === "visible") setTick((t) => t + 1); }, 10 * 60 * 1000);
    return () => clearInterval(id);
  }, []);

  useEffect(() => {
    let cancelled = false;
    setError(null);
    setOpen({});
    getFeed({ cat, limit: 96, seed: Math.floor(Math.random() * 2 ** 30) })
      .then((r) => {
        if (cancelled) return;
        setData(r);
        setCats((prev) => (prev.length ? prev : r.categories));
      })
      .catch((e: Error) => !cancelled && setError(e.message));
    return () => { cancelled = true; };
  }, [cat, tick]);

  useEffect(() => { setData(null); }, [cat]);

  const groups = data ? group(data.videos) : [];
  return (
    <>
      <div className="home-head">
        <h1>{cat || "What do you want to learn?"}</h1>
        <p>
          Start at the top and work down. Every video here was recommended by developers, and new ones arrive every day.{" "}
          <button className="linklike" onClick={() => setTick((t) => t + 1)}>Refresh</button>
        </p>
      </div>
      <div className="chips" aria-label="Topics">
        <button className={`chip${cat === "" ? " on" : ""}`} onClick={() => setCat("")}>All</button>
        {cats.slice(0, 14).map((c) => (
          <button key={c.name} className={`chip${cat === c.name ? " on" : ""}`} onClick={() => setCat(c.name)}>{c.name}</button>
        ))}
      </div>
      {data?.note && <div className="notice">{data.note}</div>}
      {data?.demo && !data.note && (
        <div className="notice">Sample data. Remove DEMO_MODE=1 from backend/.env and restart the backend to load real videos.</div>
      )}
      {error && (
        <div className="empty">
          <h2>Can&apos;t reach the server</h2>
          <p className="error">{error}. Check that the API is running and NEXT_PUBLIC_API_URL is correct.</p>
        </div>
      )}
      {!data && !error && <GridSkeleton n={6} />}
      {data && groups.length === 0 && (
        <div className="empty"><h2>No videos yet</h2><p>The feed is still loading. Try again in a minute.</p></div>
      )}
      {groups.map((g) => {
        const all = open[g.key];
        const items = all ? g.items : g.items.slice(0, SHOWN);
        return (
          <section key={g.key} className="level" aria-label={g.title}>
            <h2>{g.title}</h2>
            <span className="level-sub">{g.sub}</span>
            <div className="grid">{items.map((v) => <VideoCard key={v.video_id} v={v} q="" />)}</div>
            {g.items.length > SHOWN && (
              <p className="level-more">
                <button className="pill" onClick={() => setOpen((o) => ({ ...o, [g.key]: !all }))}>
                  {all ? "Show fewer" : `Show all ${g.items.length}`}
                </button>
              </p>
            )}
          </section>
        );
      })}
      {data && groups.length > 0 && (
        <p className="end"><Link href="/browse" className="evidence">Browse everything</Link></p>
      )}
    </>
  );
}
