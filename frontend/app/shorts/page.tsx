"use client";

import { Suspense, useCallback, useEffect, useRef, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { HeartIcon, ClockIcon } from "@/components/Icons";
import { getShorts } from "@/lib/api";
import { isLiked, isSaved, logActivity, toggleLiked, toggleSaved } from "@/lib/store";
import type { VideoResult } from "@/lib/types";

const TOPICS = ["Python", "JavaScript", "React", "Docker", "Git", "SQL", "AI", "Machine learning", "System design", "Linux", "Math", "Cybersecurity"];

const src = (id: string) =>
  `https://www.youtube-nocookie.com/embed/${encodeURIComponent(id)}?autoplay=1&mute=1&loop=1&playlist=${encodeURIComponent(id)}` +
  "&rel=0&modestbranding=1&playsinline=1";

function Short({ v, active }: { v: VideoResult; active: boolean }) {
  const [liked, setLiked] = useState(false);
  const [saved, setSaved] = useState(false);
  useEffect(() => { setLiked(isLiked(v.video_id)); setSaved(isSaved(v.video_id)); }, [v.video_id]);
  useEffect(() => { if (active) logActivity(v); }, [active, v]);
  return (
    <section className="short" data-id={v.video_id} aria-label={v.title}>
      <div className="short-frame">
        {active ? (
          <iframe src={src(v.video_id)} title={v.title} allow="autoplay; encrypted-media; picture-in-picture" allowFullScreen />
        ) : (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={v.thumbnail} alt="" loading="lazy" />
        )}
      </div>
      <div className="short-info">
        <h3>{v.title}</h3>
        <p className="sub small">{v.channel} · {v.duration}s</p>
        <a className="evidence" href={`https://www.youtube.com/watch?v=${v.video_id}`} target="_blank" rel="noreferrer">Open on YouTube</a>
      </div>
      <div className="short-actions">
        <button className={`pill${liked ? " on" : ""}`} aria-label="Like" onClick={() => setLiked(toggleLiked(v))}><HeartIcon /></button>
        <button className={`pill${saved ? " on" : ""}`} aria-label="Watch later" onClick={() => setSaved(toggleSaved(v))}><ClockIcon /></button>
      </div>
    </section>
  );
}

function Shorts() {
  const sp = useSearchParams();
  const router = useRouter();
  const q = (sp.get("q") ?? "").trim();
  const [input, setInput] = useState(q);
  const [items, setItems] = useState<VideoResult[]>([]);
  const [next, setNext] = useState<number | null>(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [active, setActive] = useState("");
  const seed = useRef(0);
  const busy = useRef(false);
  const box = useRef<HTMLDivElement | null>(null);

  const load = useCallback(async (offset: number, reset: boolean) => {
    if (busy.current) return;
    busy.current = true;
    setLoading(true);
    try {
      const r = await getShorts({ q, offset, seed: seed.current });
      setItems((prev) => {
        const base = reset ? [] : prev;
        const seen = new Set(base.map((v) => v.video_id));
        return [...base, ...r.videos.filter((v) => !seen.has(v.video_id))];
      });
      setNext(r.next_offset);
      setError(null);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      busy.current = false;
      setLoading(false);
    }
  }, [q]);

  useEffect(() => {
    setInput(q);
    seed.current = Math.floor(Math.random() * 2 ** 30);
    setItems([]); setNext(0); setActive("");
    busy.current = false;
    void load(0, true);
  }, [q, load]);

  // The short in view plays; the rest show a thumbnail. Near the end, fetch more.
  useEffect(() => {
    const root = box.current;
    if (!root || items.length === 0) return;
    const io = new IntersectionObserver((entries) => {
      for (const e of entries) {
        if (e.isIntersecting && e.intersectionRatio > 0.6) {
          const id = (e.target as HTMLElement).dataset.id ?? "";
          setActive(id);
          const idx = items.findIndex((v) => v.video_id === id);
          if (idx >= items.length - 3 && next !== null) void load(next, false);
        }
      }
    }, { root, threshold: [0.6] });
    root.querySelectorAll("section.short").forEach((el) => io.observe(el));
    return () => io.disconnect();
  }, [items, next, load]);

  function go(dir: 1 | -1) {
    const idx = Math.max(0, items.findIndex((v) => v.video_id === active));
    const target = box.current?.querySelectorAll("section.short")[idx + dir] as HTMLElement | undefined;
    target?.scrollIntoView({ behavior: "smooth" });
  }
  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if (["INPUT", "TEXTAREA", "SELECT"].includes((e.target as HTMLElement).tagName)) return;
      if (e.key === "ArrowDown" || e.key === "j") { e.preventDefault(); go(1); }
      if (e.key === "ArrowUp" || e.key === "k") { e.preventDefault(); go(-1); }
    }
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  });

  return (
    <div className="shorts-wrap">
      <form className="shorts-search" onSubmit={(e) => { e.preventDefault(); router.push(`/shorts${input.trim() ? `?q=${encodeURIComponent(input.trim())}` : ""}`); }}>
        <input aria-label="Search shorts" className="pill" value={input} onChange={(e) => setInput(e.target.value)} placeholder="Search shorts, or just scroll" />
        <button className="pill on" type="submit">Search</button>
      </form>
      <div className="chips">
        <button className={`chip${!q ? " on" : ""}`} onClick={() => router.push("/shorts")}>For you</button>
        {TOPICS.map((t) => (
          <button key={t} className={`chip${q.toLowerCase() === t.toLowerCase() ? " on" : ""}`} onClick={() => router.push(`/shorts?q=${encodeURIComponent(t)}`)}>{t}</button>
        ))}
      </div>
      {error && items.length === 0 && <div className="empty"><h2>Can&apos;t load shorts</h2><p className="error">{error}</p></div>}
      {!loading && !error && items.length === 0 && (
        <div className="empty"><h2>No shorts yet{q ? ` for ${q}` : ""}</h2><p>{q ? "Try a broader topic." : "Gathering shorts for you. Refresh in a few seconds."}</p></div>
      )}
      <div className="shorts" ref={box} style={!loading && items.length === 0 ? { display: "none" } : undefined} tabIndex={0} aria-label="Shorts feed. Use the up and down arrow keys.">
        {items.map((v) => <Short key={v.video_id} v={v} active={v.video_id === active || (!active && v === items[0])} />)}
        {loading && <p className="end">Loading...</p>}
      </div>
      {items.length > 0 && (
        <div className="short-nav">
          <button className="pill" onClick={() => go(-1)} aria-label="Previous short">↑</button>
          <button className="pill" onClick={() => go(1)} aria-label="Next short">↓</button>
        </div>
      )}
    </div>
  );
}

export default function ShortsPage() {
  return <Suspense fallback={null}><Shorts /></Suspense>;
}
