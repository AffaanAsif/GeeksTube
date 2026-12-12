"use client";

import Link from "next/link";
import { useState } from "react";
import { ago, clock, colorFor, compact, plural, range } from "@/lib/format";
import { LevelBadges } from "@/components/LevelBadges";
import type { VideoResult } from "@/lib/types";
import { rememberVideo } from "@/lib/vcache";

export function watchHref(v: VideoResult, q: string) {
  rememberVideo(v);
  const p = new URLSearchParams({
    v: v.video_id,
    s: String(v.segment.start),
    e: String(v.segment.end),
    q,
  });
  return `/watch?${p.toString()}`;
}

export function Thumb({ v, q, progress, priority }: { v: VideoResult; q: string; progress?: number; priority?: boolean }) {
  const [broken, setBroken] = useState(!v.thumbnail);
  const len = v.segment.end - v.segment.start;
  const hasSeg = v.segment.from_transcript || v.segment.start > 0;
  const shownLen = len > 0 ? len : v.duration;
  return (
    <Link href={watchHref(v, q)} className="thumb" aria-label={`Play ${v.title}`}>
      {broken ? (
        <div className="thumb-fallback" style={{ background: colorFor(v.video_id) }}>
          {v.title.length > 48 ? v.title.slice(0, 46) + "..." : v.title}
        </div>
      ) : (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={v.thumbnail} alt="" loading={priority ? "eager" : "lazy"} fetchPriority={priority ? "high" : "auto"} decoding="async" width={320} height={180} onError={() => setBroken(true)} />
      )}
      {hasSeg && v.segment.end > v.segment.start && (
        <span className="badge seg">Segment {range(v.segment.start, v.segment.end)}</span>
      )}
      {hasSeg && v.segment.end <= v.segment.start && (
        <span className="badge seg">From {clock(v.segment.start)}</span>
      )}
      {shownLen > 0 && <span className="badge dur">{clock(shownLen)}</span>}
      {progress ? (
        <span className="progress"><i style={{ width: `${Math.min(100, progress)}%` }} /></span>
      ) : null}
    </Link>
  );
}

export function Avatar({ name, id }: { name: string; id: string }) {
  return (
    <span className="avatar" style={{ background: colorFor(id + name) }} aria-hidden="true">
      {(name || "?").trim().charAt(0).toUpperCase()}
    </span>
  );
}

export function EvidenceLine({ v }: { v: VideoResult }) {
  if (!v.threads) {
    const bits = [v.views ? `${compact(v.views)} views` : "", v.likes ? `${compact(v.likes)} likes` : ""].filter(Boolean);
    return <p className="sub small">{bits.length ? `Top pick · ${bits.join(" · ")}` : "Top pick from our curated catalog"}</p>;
  }
  return (
    <p className="sub small">
      <span className="evidence">Recommended in {plural(v.threads, "thread")}</span>
      {v.upvotes > 0 ? <> · {v.upvotes} points</> : null}
    </p>
  );
}

export function VerdictBadge({ v }: { v: VideoResult }) {
  if (!v.verdict) return null;
  const label = { solves: "Works through your problem", partial: "Partly covers it", basics: "Basics only" }[v.verdict];
  return <span className={`verdict ${v.verdict}`}>{label}</span>;
}

export default function VideoCard({ v, q, progress, priority }: { v: VideoResult; q: string; progress?: number; priority?: boolean }) {
  return (
    <article className="card">
      <Thumb v={v} q={q} progress={progress} priority={priority} />
      <div className="meta">
        <Avatar name={v.channel} id={v.video_id} />
        <div>
          <h3><Link href={`/video/${encodeURIComponent(v.video_id)}`}>{v.title}</Link></h3>
          <p className="sub">{v.channel}{ago(v.published) ? ` · ${ago(v.published)}` : ""}</p>
          {(v.threads > 0 || !(v.course || v.level)) && <EvidenceLine v={v} />}
          <LevelBadges v={v} />
          <VerdictBadge v={v} />
        </div>
      </div>
    </article>
  );
}

export function GridSkeleton({ n = 8 }: { n?: number }) {
  return (
    <div className="grid" aria-busy="true" aria-label="Loading">
      {Array.from({ length: n }).map((_, i) => (
        <div key={i}>
          <div className="skeleton" style={{ aspectRatio: "16 / 9" }} />
          <div className="skeleton" style={{ height: 16, marginTop: 12, width: "90%" }} />
          <div className="skeleton" style={{ height: 14, marginTop: 8, width: "60%" }} />
        </div>
      ))}
    </div>
  );
}
