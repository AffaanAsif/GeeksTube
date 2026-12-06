"use client";

import Link from "next/link";
import { Suspense, useEffect, useMemo, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { clock } from "@/lib/format";
import {
  courseHref, getRecommendedCourse, hoursLabel, readDone, writeDone, type CourseDetail,
} from "@/lib/courselist";

function CoursePlayer() {
  const sp = useSearchParams();
  const router = useRouter();
  const id = sp.get("id") ?? "";
  const v = sp.get("v") ?? "";
  const [course, setCourse] = useState<CourseDetail | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState<string[]>([]);

  useEffect(() => {
    if (!id) return;
    let cancelled = false;
    setCourse(null);
    setError(null);
    getRecommendedCourse(id).then((c) => !cancelled && setCourse(c)).catch((e: Error) => !cancelled && setError(e.message));
    setDone(readDone(id));
    return () => { cancelled = true; };
  }, [id]);

  const items = course?.items ?? [];
  const index = useMemo(() => {
    const i = items.findIndex((x) => x.video_id === v);
    return i >= 0 ? i : 0;
  }, [items, v]);
  const current = items[index];

  function go(i: number) {
    if (items[i]) router.push(courseHref(id, items[i].video_id));
  }
  function toggleDone(vid: string) {
    const next = done.includes(vid) ? done.filter((x) => x !== vid) : [...done, vid];
    setDone(next);
    writeDone(id, next);
  }

  if (!id) return <div className="empty"><h2>No course chosen</h2><p><Link href="/courses">Back to courses</Link></p></div>;
  if (error) return <div className="empty"><h2>Could not load this course</h2><p className="error">{error}</p><p><Link href="/courses">Back to courses</Link></p></div>;
  if (!course || !current) return <div className="empty"><p>Loading the course...</p></div>;

  const src =
    `https://www.youtube-nocookie.com/embed/${encodeURIComponent(current.video_id)}?autoplay=1&rel=0&modestbranding=1`;
  const pct = Math.round((done.length / Math.max(items.length, 1)) * 100);

  return (
    <div className="course-layout">
      <div className="course-main">
        <p className="sub small"><Link href="/courses">Courses</Link> / Recommended</p>
        <div className="player">
          <iframe
            key={current.video_id}
            src={src}
            title={current.title}
            allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
            allowFullScreen
          />
        </div>
        <h1 className="course-lecture">{index + 1}. {current.title}</h1>
        <div className="actions">
          <button className="pill" disabled={index === 0} onClick={() => go(index - 1)}>Previous</button>
          <button className="pill on" disabled={index >= items.length - 1} onClick={() => go(index + 1)}>Next lecture</button>
          <button className={`pill${done.includes(current.video_id) ? " on" : ""}`} onClick={() => toggleDone(current.video_id)}>
            {done.includes(current.video_id) ? "Done" : "Mark as done"}
          </button>
        </div>
        <div className="course-about">
          <b>{course.title}</b>
          <span className="sub small">
            {course.channel} · {items.length} lectures · {hoursLabel(course.seconds)}{course.level ? ` · ${course.level}` : ""}
          </span>
          {course.evidence.length > 0 && (
            <span className="sub small">
              Recommended in {course.threads} {course.threads === 1 ? "place" : "places"}:{" "}
              {course.evidence.map((e, i) => (
                <span key={e.url}>{i > 0 ? ", " : ""}<a href={e.url} target="_blank" rel="noreferrer" className="evidence">{e.source}</a></span>
              ))}
            </span>
          )}
        </div>
      </div>
      <aside className="course-side">
        <div className="course-progress"><span>{done.length} of {items.length} done</span><div className="rprogress"><span style={{ width: `${pct}%` }} /></div></div>
        <ol className="lec-list">
          {items.map((it, i) => (
            <li key={it.video_id}>
              <Link href={courseHref(id, it.video_id)} className={`lec${i === index ? " on" : ""}${done.includes(it.video_id) ? " done" : ""}`}>
                <span className="lec-n">{done.includes(it.video_id) ? "✓" : i + 1}</span>
                <span className="lec-t">{it.title}</span>
                <span className="lec-d">{clock(it.duration)}</span>
              </Link>
            </li>
          ))}
        </ol>
      </aside>
    </div>
  );
}

export default function CoursePage() {
  return <Suspense fallback={null}><CoursePlayer /></Suspense>;
}
