"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { clock } from "@/lib/format";
import { dropResume, getContinue, type Resume } from "@/lib/resume";

export default function ContinueRow({ limit = 6, title = "Continue watching" }: { limit?: number; title?: string }) {
  const [list, setList] = useState<Resume[]>([]);
  useEffect(() => setList(getContinue(limit)), [limit]);
  if (list.length === 0) return null;
  return (
    <section className="cont" aria-label={title}>
      <h2>{title}</h2>
      <div className="cont-row">
        {list.map((r) => {
          const pct = r.dur > 0 ? Math.min(100, Math.round((r.t / r.dur) * 100)) : 0;
          return (
            <div className="cont-card" key={r.video.video_id}>
              <Link href={`/watch?v=${encodeURIComponent(r.video.video_id)}`} className="thumb" aria-label={`Continue ${r.video.title}`}>
                {r.video.thumbnail && (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={r.video.thumbnail} alt="" loading="lazy" decoding="async" width={320} height={180} />
                )}
                <span className="badge dur">Resume {clock(r.t)}</span>
                {pct > 0 && <span className="progress"><i style={{ width: `${pct}%` }} /></span>}
              </Link>
              <Link href={`/watch?v=${encodeURIComponent(r.video.video_id)}`} className="cont-title">{r.video.title}</Link>
              <p className="sub small">
                {r.video.channel}{pct > 0 ? ` · ${pct}% watched` : ""}{" "}
                <button className="linklike" onClick={() => { dropResume(r.video.video_id); setList(getContinue(limit)); }} aria-label="Remove from continue watching">Remove</button>
              </p>
            </div>
          );
        })}
      </div>
    </section>
  );
}
