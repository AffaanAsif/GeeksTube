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
  initial,
}: {
  cat?: string;
  sub?: string;
  mode?: string;
  dur?: string;
  onMeta?: (m: FeedMeta) => void;
  emptyHint?: string;
  /** The first page, fetched on the server, so the first thumbnails are already in the HTML. */
  initial?: FeedResponse | null;
}) {
  const [videos, setVideos] = useState<FeedVideo[]>(initial?.videos ?? []);
  const [done, setDone] = useState(initial ? initial.next_offset === null : false);
  const [loading, setLoading] = useState(!initial);
  const fromServer = useRef(!!initial);
  const [error, setError] = useState<string | null>(null);
  const next = useRef<number | null>(0);
  const seed = useRef(0);
  const busy = useRef(false);
  const gen = useRef(0);
  const tries = useRef(0);
  const sentinel = useRef<HTMLDivElement | null>(null);
  const onMetaRef = useRef(onMeta);
  onMetaRef.current = onMeta;

  const loadMore = useCallback(async () => {
    if (busy.current || next.current === null) return;
    busy.current = true;
    setLoading(true);
    const g = gen.current;
    let retrying = false;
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
        // The free API host sleeps when idle: wait and retry quietly before showing anything
        if (next.current === 0 && tries.current < 4) {
          retrying = true;
          const wait = [3000, 6000, 10000, 15000][tries.current++];
          setTimeout(() => {
            if (g === gen.current) { busy.current = false; void loadMore(); }
          }, wait);
          return;
        }
        setError((e as Error).message);
      }
    } finally {
      if (g === gen.current && !retrying) {
        busy.current = false;
        setLoading(false);
      }
    }
  }, [cat, sub, mode, dur]);

  // New filter or new visit: start over with a fresh seed
  useEffect(() => {
    gen.current += 1;
    busy.current = false;
    if (fromServer.current && initial) {
      // Keep the server-rendered first page and carry on from where it stopped.
      fromServer.current = false;
      next.current = initial.next_offset;
      seed.current = initial.seed;
      onMetaRef.current?.({ categories: initial.categories, demo: initial.demo, note: initial.note, total: initial.total });
      return;
    }
    next.current = 0;
    seed.current = Math.floor(Math.random() * 2 ** 30);
    tries.current = 0;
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

  if (error && videos.length === 0) {
    return (
      <div className="empty">
        <h2>Videos are taking a moment to load</h2>
        <p>Our server may be waking up. Please try again in a few seconds.</p>
        <button className="pill" onClick={() => { tries.current = 0; setError(null); void loadMore(); }}>Try again</button>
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
      {videos.length === 0 && <GridSkeleton n={12} />}
      {videos.length > 0 && (
        <div className="grid">
          {videos.map((v, i) => <VideoCard key={v.video_id} v={v} q="" priority={i < 4} />)}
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
