"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import VideoCard from "@/components/VideoCard";
import { ResourceList } from "@/components/ResourceList";
import { UPDATED } from "@/lib/site";
import { getRepos, getResources, search } from "@/lib/api";
import { RepoCard } from "@/components/RepoCard";
import type { Link as Ext, Repo, ResourcesResponse, Roadmap, RoadmapStep, SearchResponse } from "@/lib/types";

type Loaded = { videos: SearchResponse | null; papers: ResourcesResponse | null; articles: ResourcesResponse | null };

function useDone(slug: string) {
  const key = `lt_road_${slug}`;
  const [done, setDone] = useState<number[]>([]);
  useEffect(() => {
    try { setDone(JSON.parse(localStorage.getItem(key) || "[]")); } catch { /* storage unavailable */ }
  }, [key]);
  function toggle(i: number) {
    setDone((d) => {
      const next = d.includes(i) ? d.filter((x) => x !== i) : [...d, i];
      try { localStorage.setItem(key, JSON.stringify(next)); } catch { /* storage unavailable */ }
      return next;
    });
  }
  return { done, toggle };
}

const KINDS: Record<string, string> = {
  wargame: "Wargame", ctf: "CTF", interactive: "Interactive", exercises: "Exercises", sandbox: "Sandbox",
  project: "Project", tool: "Tool", course: "Course", book: "Book", reference: "Reference",
};

function LinkGrid({ items }: { items: Ext[] }) {
  return (
    <div className="linkgrid">
      {items.map((l) => (
        <a key={l.url} className="linkcard" href={l.url} target="_blank" rel="noopener noreferrer">
          <b>{l.title}</b>{l.kind && <span className="lab-kind">{KINDS[l.kind] ?? l.kind}</span>}
          {l.note && <span className="sub small">{l.note}</span>}
        </a>
      ))}
    </div>
  );
}

const empty = (q: string): ResourcesResponse => ({ query: q, papers: [], articles: [] });


export function RoadmapView({ road, storageKey }: { road: Roadmap; storageKey: string }) {
  const [open, setOpen] = useState<number | null>(null);
  const [loaded, setLoaded] = useState<Record<number, Loaded>>({});
  const { done, toggle } = useDone(storageKey);
  const [repos, setRepos] = useState<Repo[]>([]);
  useEffect(() => { getRepos({ tag: road.slug }).then((r) => setRepos(r.slice(0, 6))).catch(() => {}); }, [road.slug]);

  function openStep(i: number, st: RoadmapStep) {
    setOpen(open === i ? null : i);
    if (loaded[i]) return;
    setLoaded((l) => ({ ...l, [i]: { videos: null, papers: null, articles: null } }));
    const put = (patch: Partial<Loaded>) => setLoaded((l) => ({ ...l, [i]: { ...l[i], ...patch } }));
    search(st.query).then((v) => put({ videos: v })).catch(() => put({ videos: { query: st.query, gaps: [], results: [], demo: false, note: null } }));
    getResources(st.papers, { kind: "papers", sort: "cited" }).then((r) => put({ papers: r })).catch(() => put({ papers: empty(st.papers) }));
    getResources(st.articles, { kind: "articles" }).then((r) => put({ articles: r })).catch(() => put({ articles: empty(st.articles) }));
  }

  const pct = Math.round((done.length / road.steps.length) * 100);
  const hours = road.steps.reduce((n, s) => n + s.hours, 0);

  return (
    <div className="road">
      <p className="sub small"><Link href="/roadmaps">Roadmaps</Link> / {road.title}</p>
      <h1 className="road-title">{road.title}</h1>
      <p className="sub small">Last updated {UPDATED}. <Link href="/how-we-choose">How videos are chosen</Link></p>
      <p className="sub">{road.description} · {road.steps.length} steps · about {hours} hours</p>
      <div className="rprogress" aria-label={`${pct}% done`}><span style={{ width: `${pct}%` }} /></div>
      <p className="sub small" style={{ marginBottom: 16 }}>{done.length} of {road.steps.length} steps done</p>

      <ol className="steps">
        {road.steps.map((st, i) => {
          const l = loaded[i];
          return (
            <li key={st.title} className={`step${done.includes(i) ? " done" : ""}`}>
              <div className="step-head">
                <input
                  type="checkbox" checked={done.includes(i)} onChange={() => toggle(i)}
                  aria-label={`Mark ${st.title} done`}
                />
                <div>
                  <h3>{i + 1}. {st.title}</h3>
                  <p className="sub">{st.summary}</p>
                  <p className="outcome">After this step: {st.outcome}</p>
                  <div className="step-meta">
                    <span className={`badge-level ${st.level}`}>{st.level}</span>
                    <span className="sub small">about {st.hours} hours{st.labs.length ? ` · ${st.labs.length} labs · ${st.docs.length} docs and books` : ""}</span>
                  </div>
                </div>
                <button className="chip" onClick={() => openStep(i, st)}>
                  {open === i ? "Hide" : "Open step"}
                </button>
              </div>
              {open === i && (
                <div className="step-body">
                  <h4>Videos and courses</h4>
                  {!l?.videos && <p className="sub">Finding videos. The first search can take a minute.</p>}
                  {l?.videos && l.videos.results.length === 0 && <p className="sub">{l.videos.note || "No videos found right now."}</p>}
                  <div className="grid">
                    {l?.videos?.results.slice(0, 4).map((v) => <VideoCard key={v.video_id} v={v} q={st.query} />)}
                  </div>
                  <p className="sub small"><Link href={`/results?q=${encodeURIComponent(st.query)}`}>See all videos for this step</Link></p>

                  <h4>Research papers</h4>
                  {!l?.papers && <p className="sub">Loading…</p>}
                  {l?.papers && <ResourceList items={l.papers.papers.slice(0, 4)} empty="No papers found yet" />}
                  <p className="sub small"><Link href={`/results?q=${encodeURIComponent(st.papers)}&tab=papers`}>See all papers on this topic</Link></p>

                  <h4>Articles and reading</h4>
                  {!l?.articles && <p className="sub">Loading…</p>}
                  {l?.articles && <ResourceList items={l.articles.articles.slice(0, 4)} empty="No articles found yet" />}
                  <p className="sub small"><Link href={`/results?q=${encodeURIComponent(st.articles)}&tab=articles`}>See all articles</Link></p>

                  {st.labs.length > 0 && <><h4>Labs and hands-on practice</h4><LinkGrid items={st.labs} /></>}
                  {st.docs.length > 0 && <><h4>Docs and books</h4><LinkGrid items={st.docs} /></>}
                </div>
              )}
            </li>
          );
        })}
      </ol>
      {repos.length > 0 && (
        <>
          <h3 style={{ marginTop: 24 }}>GitHub repos for this path</h3>
          <div className="repo-grid">{repos.map((r) => <RepoCard key={`${r.owner}/${r.name}`} r={r} />)}</div>
          <p className="sub small"><Link href="/repos">See all repos</Link></p>
        </>
      )}
      <div className="capstone">
        <h3>Final project: {road.capstone.title}</h3>
        <p className="sub">{road.capstone.description}</p>
      </div>
    </div>
  );
}
