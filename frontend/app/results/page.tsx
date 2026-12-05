"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import { Avatar, EvidenceLine, GridSkeleton, Thumb, VerdictBadge, watchHref } from "@/components/VideoCard";
import { LevelBadges } from "@/components/LevelBadges";
import { ResourcePanel } from "@/components/ResourcePanel";
import { search } from "@/lib/api";
import { SOURCE_LABEL } from "@/lib/format";
import type { SearchResponse } from "@/lib/types";

const FILTERS = ["all", "reddit", "stackexchange", "hackernews"] as const;
type Tab = "videos" | "papers" | "articles";
const LEVELS = ["all", "course", "beginner", "intermediate", "advanced"] as const;
const LEVEL_LABEL: Record<(typeof LEVELS)[number], string> = {
  all: "All levels", course: "Full courses", beginner: "Beginner", intermediate: "Intermediate", advanced: "Advanced",
};

const TIMES = [
  { key: "any", label: "Any length", max: Infinity },
  { key: "15", label: "Under 15 min", max: 15 * 60 },
  { key: "45", label: "Under 45 min", max: 45 * 60 },
  { key: "120", label: "Under 2 hours", max: 120 * 60 },
] as const;

export default function ResultsPage() {
  const sp = useSearchParams();
  const q = sp.get("q") ?? "";
  const tabParam = sp.get("tab");
  const [data, setData] = useState<SearchResponse | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [filter, setFilter] = useState<(typeof FILTERS)[number]>("all");
  const [tab, setTab] = useState<Tab>("videos");
  const [level, setLevel] = useState<(typeof LEVELS)[number]>("all");
  const [time, setTime] = useState<(typeof TIMES)[number]["key"]>("any");
  const [englishOnly, setEnglishOnly] = useState(true);

  useEffect(() => {
    if (q.trim().length < 2) return;
    let cancelled = false;
    setData(null);
    setError(null);
    setFilter("all");
    setTab(tabParam === "papers" || tabParam === "articles" ? tabParam : "videos");
    setLevel("all");
    setTime("any");
    search(q)
      .then((d) => !cancelled && setData(d))
      .catch((e: Error) => !cancelled && setError(e.message));
    return () => {
      cancelled = true;
    };
  }, [q, tabParam]);

  const counts = useMemo(() => {
    const c: Record<string, number> = { all: data?.results.length ?? 0, course: 0, beginner: 0, intermediate: 0, advanced: 0 };
    for (const v of data?.results ?? []) {
      if (v.course) c.course++;
      const l = (v.level || "").toLowerCase();
      if (l in c) c[l]++;
    }
    return c;
  }, [data]);
  const hasLevels = counts.course + counts.beginner + counts.intermediate + counts.advanced > 0;
  const nonEnglish = useMemo(() => (data?.results ?? []).filter((v) => v.english === false).length, [data]);
  const shown = useMemo(
    () =>
      data
        ? data.results.filter(
            (v) =>
              (!englishOnly || v.english !== false) &&
              (time === "any" || v.duration <= (TIMES.find((x) => x.key === time)?.max ?? Infinity)) &&
              (filter === "all" || (v.sources[filter] ?? 0) > 0) &&
              (level === "all" || (level === "course" ? !!v.course : (v.level || "").toLowerCase() === level)),
          )
        : [],
    [data, filter, level, time, englishOnly],
  );

  if (q.trim().length < 2) {
    return (
      <div className="empty">
        <h2>Search for a topic or a problem</h2>
        <p>Describe the exact problem or paste the error message in the search box.</p>
      </div>
    );
  }

  return (
    <div className="results">
      <div className="chips">
        {(["videos", "papers", "articles"] as const).map((t) => (
          <button key={t} className={`chip tab${t === tab ? " on" : ""}`} onClick={() => setTab(t)}>
            {t === "videos" ? "Videos" : t === "papers" ? "Papers" : "Articles"}
          </button>
        ))}
      </div>
      {tab === "papers" && <ResourcePanel key={`p-${q}`} query={q} kind="papers" />}
      {tab === "articles" && <ResourcePanel key={`a-${q}`} query={q} kind="articles" />}
      {tab === "videos" && data && hasLevels && (
        <div className="chips">
          {LEVELS.filter((l) => l === "all" || counts[l] > 0).map((l) => (
            <button key={l} className={`chip${l === level ? " on" : ""}`} onClick={() => setLevel(l)}>
              {LEVEL_LABEL[l]} ({counts[l]})
            </button>
          ))}
        </div>
      )}
      {tab === "videos" && data && (
        <div className="chips">
          {TIMES.map((x) => (
            <button key={x.key} className={`chip${x.key === time ? " on" : ""}`} onClick={() => setTime(x.key)}>
              {x.label}
            </button>
          ))}
          {nonEnglish > 0 && (
            <button className={`chip${englishOnly ? " on" : ""}`} onClick={() => setEnglishOnly((e) => !e)}>
              {englishOnly ? `English only (${nonEnglish} hidden)` : "Showing all languages"}
            </button>
          )}
          <Link className="chip" href={`/quiz?topic=${encodeURIComponent(q)}`}>Test yourself</Link>
        </div>
      )}
      {tab === "videos" && <div className="chips">
        {FILTERS.map((f) => (
          <button key={f} className={`chip${f === filter ? " on" : ""}`} onClick={() => setFilter(f)}>
            {f === "all" ? "All sources" : SOURCE_LABEL[f]}
          </button>
        ))}
      </div>}

      {tab === "videos" && error && (
        <div className="empty">
          <h2>Something went wrong</h2>
          <p className="error">{error}</p>
        </div>
      )}
      {tab === "videos" && !data && !error && (
        <>
          <p className="sub" style={{ marginBottom: 16 }}>
            Reading threads and checking transcripts. The first search for a problem can take up to a minute.
          </p>
          <GridSkeleton n={3} />
        </>
      )}

      {tab === "videos" && data?.note && <div className="notice">{data.note}</div>}
      {tab === "videos" && data && data.gaps.length > 0 && (
        <div className="gapline">
          <b>Likely gaps behind this problem:</b> {data.gaps.join(" · ")}
        </div>
      )}
      {tab === "videos" && data && shown.length === 0 && !error && (
        <div className="empty">
          <h2>No matching videos</h2>
          <p>Try the exact name of the subject (for example "C++"), or describe the error message or the command that fails.</p>
        </div>
      )}

      {tab === "videos" && shown.map((v, i) => (
        <article className="row" key={v.video_id}>
          <Thumb v={v} q={q} />
          <div className="info">
            {i === 0 && filter === "all" && <span className="verdict solves" style={{ marginBottom: 6 }}>Top match</span>}
            <h3><Link href={watchHref(v, q)}>{v.title}</Link></h3>
            {(v.threads > 0 || !(v.course || v.level)) && <EvidenceLine v={v} />}
            <div className="channel">
              <Avatar name={v.channel} id={v.video_id} />
              <span className="sub">{v.channel}</span>
            </div>
            <LevelBadges v={v} />
            <VerdictBadge v={v} />
            {v.outcomes.length > 0 && (
              <ul className="outcomes">
                {v.outcomes.map((o) => <li key={o}>{o}</li>)}
              </ul>
            )}
          </div>
        </article>
      ))}
    </div>
  );
}
