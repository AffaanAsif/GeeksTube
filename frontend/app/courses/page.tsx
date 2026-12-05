"use client";

import { Suspense, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import VideoCard, { GridSkeleton } from "@/components/VideoCard";
import { getCourseProviders, getCourseVideos, type CourseProvider } from "@/lib/api";
import type { VideoResult } from "@/lib/types";

function Courses() {
  const sp = useSearchParams();
  const router = useRouter();
  const slug = sp.get("p") ?? "";
  const q = sp.get("q") ?? "";
  const [providers, setProviders] = useState<CourseProvider[] | null>(null);
  const [links, setLinks] = useState<{ name: string; url: string; note: string }[]>([]);
  const [videos, setVideos] = useState<VideoResult[] | null>(null);
  const [input, setInput] = useState(q);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    getCourseProviders().then((d) => { setProviders(d.providers); setLinks(d.links); }).catch((e: Error) => setError(e.message));
  }, []);

  useEffect(() => {
    setInput(q);
    if (!slug) { setVideos(null); return; }
    let cancelled = false;
    setVideos(null);
    getCourseVideos(slug, q).then((d) => !cancelled && setVideos(d.videos)).catch((e: Error) => !cancelled && setError(e.message));
    return () => { cancelled = true; };
  }, [slug, q]);

  const current = providers?.find((p) => p.slug === slug);

  if (error) return <div className="empty"><h2>Can&apos;t load courses</h2><p className="error">{error}</p></div>;

  if (!slug) {
    return (
      <>
        <div className="section-head"><h2>Free courses</h2><span>Play full university lectures here, no enrolling</span></div>
        <div className="grid">
          {(providers ?? []).map((p) => (
            <Link key={p.slug} href={`/courses?p=${p.slug}`} className="course-card">
              <span className="course-mark" aria-hidden="true">{p.name.slice(0, 1)}</span>
              <h3>{p.name}</h3>
              <p className="sub">{p.blurb}</p>
              <p className="sub small">{p.videos > 0 ? `${p.videos} lectures and courses` : "Filling up. Check back after the next update."}</p>
            </Link>
          ))}
        </div>
        {links.length > 0 && (
          <>
            <h3 style={{ margin: "28px 0 8px" }}>More free learning (opens the original site)</h3>
            <ul className="plain">
              {links.map((l) => (
                <li key={l.url}><a href={l.url} target="_blank" rel="noreferrer">{l.name}</a> <span className="sub small">· {l.note}</span></li>
              ))}
            </ul>
          </>
        )}
      </>
    );
  }

  return (
    <>
      <div className="section-head">
        <h2>{current?.name ?? "Courses"}</h2>
        <Link href="/courses" className="evidence">All providers</Link>
      </div>
      <form onSubmit={(e) => { e.preventDefault(); router.push(`/courses?p=${slug}&q=${encodeURIComponent(input.trim())}`); }}
            style={{ display: "flex", gap: 8, marginBottom: 16 }}>
        <input aria-label="Search this provider" className="pill" style={{ minWidth: 260 }} value={input} onChange={(e) => setInput(e.target.value)} placeholder={`Search ${current?.name ?? "courses"}, for example algorithms`} />
        <button className="pill on" type="submit">Search</button>
        {current?.site && <a className="pill" href={current.site} target="_blank" rel="noreferrer">Official site</a>}
      </form>
      {!videos && <GridSkeleton n={8} />}
      {videos && videos.length === 0 && (
        <div className="empty"><h2>Nothing here yet</h2><p>{q ? "No lectures match that search." : "This provider has not been crawled yet."}</p></div>
      )}
      {videos && videos.length > 0 && (
        <div className="grid">{videos.map((v) => <VideoCard key={v.video_id} v={v} q="" />)}</div>
      )}
    </>
  );
}

export default function CoursesPage() {
  return <Suspense fallback={null}><Courses /></Suspense>;
}
