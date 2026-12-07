"use client";

import { Suspense, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import VideoCard, { GridSkeleton } from "@/components/VideoCard";
import { getCourseProviders, getCourseVideos, getShelves, searchCourses, type CourseProvider, type Shelf } from "@/lib/api";
import type { VideoResult } from "@/lib/types";
import RecommendedCourses from "@/components/RecommendedCourses";
import ScrollRow from "@/components/ScrollRow";

function Courses() {
  const sp = useSearchParams();
  const router = useRouter();
  const slug = sp.get("p") ?? "";
  const q = sp.get("q") ?? "";
  const [shelves, setShelves] = useState<Shelf[] | null>(null);
  const [total, setTotal] = useState(0);
  const [more, setMore] = useState(false);
  const [categories, setCategories] = useState<string[]>([]);
  const [providers, setProviders] = useState<CourseProvider[]>([]);
  const [links, setLinks] = useState<{ name: string; url: string; note: string }[]>([]);
  const [cat, setCat] = useState("All");
  const [videos, setVideos] = useState<VideoResult[] | null>(null);
  const [input, setInput] = useState(q);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    getCourseProviders().then((d) => { setProviders(d.providers); setLinks(d.links); }).catch(() => undefined);
  }, []);

  // Shelves load a few at a time, for the chosen category only, so the page stays quick
  useEffect(() => {
    let cancelled = false;
    setShelves(null);
    getShelves(cat, 0, 8).then((d) => { if (cancelled) return; setShelves(d.shelves); setTotal(d.total); setCategories(d.categories); })
      .catch((e: Error) => !cancelled && setError(e.message));
    return () => { cancelled = true; };
  }, [cat]);

  const end = useRef<HTMLDivElement | null>(null);
  const loadMore = () => {
    if (!shelves || more) return;
    setMore(true);
    getShelves(cat, shelves.length, 8)
      .then((d) => setShelves((cur) => [...(cur ?? []), ...d.shelves]))
      .catch((e: Error) => setError(e.message))
      .finally(() => setMore(false));
  };


  // A provider page or a search across all providers
  useEffect(() => {
    setInput(q);
    if (!slug && q.trim().length < 2) { setVideos(null); return; }
    let cancelled = false;
    setVideos(null);
    const job = slug ? getCourseVideos(slug, q).then((d) => d.videos) : searchCourses(q).then((d) => d.videos);
    job.then((v) => !cancelled && setVideos(v)).catch((e: Error) => !cancelled && setError(e.message));
    return () => { cancelled = true; };
  }, [slug, q]);

  // load the next sources by themselves as the bottom of the page comes into view
  useEffect(() => {
    const el = end.current;
    if (!el || !("IntersectionObserver" in window)) return;
    const io = new IntersectionObserver((e) => { if (e[0].isIntersecting) loadMore(); }, { rootMargin: "600px" });
    io.observe(el);
    return () => io.disconnect();
  });

  const current = providers.find((p) => p.slug === slug);
  const showing = slug || q.trim().length >= 2;

  if (error) return <div className="empty"><h2>Can&apos;t load courses</h2><p className="error">{error}</p></div>;

  const search = (
    <form onSubmit={(e) => { e.preventDefault(); const t = input.trim(); router.push(slug ? `/courses?p=${slug}&q=${encodeURIComponent(t)}` : t ? `/courses?q=${encodeURIComponent(t)}` : "/courses"); }}
          style={{ display: "flex", gap: 8, marginBottom: 14, flexWrap: "wrap" }}>
      <input aria-label="Search courses" className="pill" style={{ minWidth: 280, flex: 1 }} value={input} onChange={(e) => setInput(e.target.value)}
             placeholder={slug ? `Search ${current?.name ?? "this provider"}` : "Search every course and lecture, for example operating systems"} />
      <button className="pill on" type="submit">Search</button>
      {current?.site && <a className="pill" href={current.site} target="_blank" rel="noreferrer">Official site</a>}
    </form>
  );

  if (showing) {
    return (
      <>
        <div className="section-head">
          <h2>{slug ? current?.name ?? "Courses" : `Courses and lectures: ${q}`}</h2>
          <Link href="/courses" className="evidence">Back to all courses</Link>
        </div>
        {search}
        {!videos && <GridSkeleton n={8} />}
        {videos && videos.length === 0 && (
          <div className="empty"><h2>Nothing found</h2><p>{q ? "No lectures match that search. Try a broader topic." : "This provider has not been crawled yet."}</p></div>
        )}
        {videos && videos.length > 0 && <div className="grid">{videos.map((v) => <VideoCard key={v.video_id} v={v} q="" />)}</div>}
      </>
    );
  }

  const list = shelves ?? [];
  return (
    <>
      <div className="section-head"><h2>Courses</h2><span>Free lectures from {providers.length || "many"} sources, played right here</span></div>
      {search}
      <RecommendedCourses />
      <div className="chips">
        {["All", ...categories].map((c) => (
          <button key={c} className={`chip${c === cat ? " on" : ""}`} onClick={() => setCat(c)}>{c}</button>
        ))}
      </div>
      {!shelves && <GridSkeleton n={8} />}
      {shelves && list.length === 0 && (
        <div className="empty"><h2>Courses are loading in</h2><p>The first crawl has not finished. Check back soon.</p></div>
      )}
      {list.map((s) => (
        <section key={s.slug} className="shelf">
          <div className="section-head">
            <h3>{s.name} <span className="sub small">· {s.count} lectures</span></h3>
            <Link href={`/courses?p=${s.slug}`} className="evidence">See all</Link>
          </div>
          <p className="sub small" style={{ margin: "0 0 8px" }}>{s.blurb}</p>
          <ScrollRow>
            {s.videos.map((v) => <div className="shelf-item" key={v.video_id}><VideoCard v={v} q="" /></div>)}
          </ScrollRow>
        </section>
      ))}
      {shelves && shelves.length < total && (
        <div ref={end} style={{ display: "flex", justifyContent: "center", margin: "8px 0 20px" }}>
          <button className="pill" onClick={loadMore} disabled={more}>{more ? "Loading" : `Show more sources (${total - shelves.length} left)`}</button>
        </div>
      )}
      {links.length > 0 && (
        <details style={{ margin: "16px 0" }}>
          <summary className="sub small" style={{ cursor: "pointer" }}>More free learning (opens the original site)</summary>
          <ul className="plain">{links.map((l) => <li key={l.url}><a href={l.url} target="_blank" rel="noreferrer">{l.name}</a> <span className="sub small">· {l.note}</span></li>)}</ul>
        </details>
      )}
    </>
  );
}

export default function CoursesPage() {
  return <Suspense fallback={null}><Courses /></Suspense>;
}
