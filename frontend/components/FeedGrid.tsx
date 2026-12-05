"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { getFeed } from "@/lib/api";
import type { FeedResponse, FeedVideo } from "@/lib/types";
import VideoCard, { GridSkeleton } from "./VideoCard";

export type FeedMeta = Pick<FeedResponse, "categories" | "demo" | "note" | "total">;

const PAGE = 24;

/**
 * An endless grid, like YouTube: it fetches the next page when you scroll near the bottom.
 * Every mount (and every filter change) uses a new random seed, so a reload shows a fresh mix
 * while paging inside one visit stays consistent.
 */
export default function FeedGrid({
  cat = "",
  sub = "",
  mode = "",
  dur = "",
  onMeta,
  emptyHint,
}: {
  cat?: string;
  sub?: string;
  mode?: string;
  dur?: string;
  onMeta?: (m: FeedMeta) => void;
  emptyHint?: string;
}) {
  const [videos, setVideos] = useState<FeedVideo[]>([]);
  const [done, setDone] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [slow, setSlow] = useState(false);
  const tries = useRef(0);
  const next = useRef<number | null>(0);
  const seed = useRef(0);
  const busy = useRef(false);
  const gen = useRef(0);
  const sentinel = useRef<HTMLDivElement | null>(null);
  const onMetaRef = useRef(onMeta);
  onMetaRef.current = onMeta;

  const loadMore = useCallback(async () => {
    if (busy.current || next.current === null) return;
    busy.current = true;
    setLoading(true);
    const g = gen.current;
    try {
      const r = await getFeed({ cat, sub, mode, dur, limit: PAGE, offset: next.current, seed: seed.current });
      if (g !== gen.current) return;
      setVideos((prev) => {
        const seen = new Set(prev.map((v) => v.video_id));
        return [...prev, ...r.videos.filter((v) => !seen.has(v.video_id))];
      });
      next.current = r.next_offset;
      setDone(r.next_offset === null);
      setError(null);
      tries.current = 0;
      onMetaRef.current?.({ categories: r.categories, demo: r.demo, note: r.note, total: r.total });
    } catch (e) {
      if (g === gen.current) {
        setError((e as Error).message);
        // A free server that was asleep needs a minute to wake up: keep trying quietly
        if (tries.current < 15) {
          tries.current += 1;
          setTimeout(() => { if (g === gen.current && next.current !== null) void loadMore(); }, 5000);
        }
      }
    } finally {
      if (g === gen.current) {
        busy.current = false;
        setLoading(false);
      }
    }
  }, [cat, sub, mode, dur]);

  useEffect(() => {
    if (!loading || videos.length > 0) { setSlow(false); return; }
    const t = setTimeout(() => setSlow(true), 6000);
    return () => clearTimeout(t);
  }, [loading, videos.length]);

  // New filter or new visit: start over with a fresh seed
  useEffect(() => {
    gen.current += 1;
    busy.current = false;
    next.current = 0;
    seed.current = Math.floor(Math.random() * 2 ** 30);
    setVideos([]);
    setDone(false);
    setError(null);
    void loadMore();
  }, [loadMore]);

  // Load the next page whenever the bottom marker comes within reach
  useEffect(() => {
    const el = sentinel.current;
    if (!el || done || error) return;
    const io = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) void loadMore();
      },
      { rootMargin: "900px 0px" },
    );
    io.observe(el);
    return () => io.disconnect();
  }, [videos.length, done, error, loadMore]);

  const waking = videos.length === 0 && (slow || (!!error && tries.current < 15));
  if (error && videos.length === 0 && !waking) {
    return (
      <div className="empty">
        <h2>Can&apos;t reach the server</h2>
        <p className="error">{error}. Check that the API is running and NEXT_PUBLIC_API_URL is correct.</p>
        <button className="pill" onClick={() => { setError(null); void loadMore(); }}>Try again</button>
      </div>
    );
  }
  if (!loading && videos.length === 0) {
    return (
      <div className="empty">
        <h2>No videos match</h2>
        <p>{emptyHint ?? "Try another topic."}</p>
      </div>
    );
  }
  return (
    <>
      {waking && (
        <div className="notice">
          The server is waking up (the free plan sleeps when nobody visits). This can take up to a minute. The videos will appear by themselves.
        </div>
      )}
      {videos.length === 0 && <GridSkeleton n={12} />}
      {videos.length > 0 && (
        <div className="grid">
          {videos.map((v) => <VideoCard key={v.video_id} v={v} q="" />)}
        </div>
      )}
      {videos.length > 0 && loading && <GridSkeleton n={4} />}
      {error && videos.length > 0 && (
        <p className="empty"><button className="pill" onClick={() => { setError(null); void loadMore(); }}>Load more</button></p>
      )}
      {done && videos.length > 0 && <p className="end">That&apos;s everything for now.</p>}
      <div ref={sentinel} style={{ height: 1 }} aria-hidden="true" />
    </>
  );
}
