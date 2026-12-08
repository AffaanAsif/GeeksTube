"use client";

import { useEffect, useMemo, useState } from "react";
import { RepoCard } from "@/components/RepoCard";
import { getRepos } from "@/lib/api";
import type { Repo } from "@/lib/types";

export default function ReposPage() {
  const [all, setAll] = useState<Repo[] | null>(null);
  const [error, setError] = useState(false);
  const [q, setQ] = useState("");
  const [cat, setCat] = useState("");
  const [level, setLevel] = useState("");

  useEffect(() => { getRepos().then(setAll).catch(() => setError(true)); }, []);

  const cats = useMemo(() => Array.from(new Set((all ?? []).map((r) => r.category))).sort(), [all]);
  const shown = useMemo(() => {
    const t = q.trim().toLowerCase();
    return (all ?? []).filter((r) =>
      (!cat || r.category === cat) && (!level || r.level === level) &&
      (!t || `${r.owner} ${r.name} ${r.why} ${r.category}`.toLowerCase().includes(t)));
  }, [all, q, cat, level]);

  return (
    <div>
      <h1 className="road-title">GitHub repos for learning</h1>
      <p className="sub">Hand-picked repositories with thousands of stars: books, courses, projects, cheat sheets and files you can copy. Repos with an open license open here with their README. The rest open on GitHub.</p>
      <div className="repo-bar">
        <input className="input" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search repos, e.g. docker, interview, python" aria-label="Search repos" />
        <select className="chip" value={cat} onChange={(e) => setCat(e.target.value)} aria-label="Category">
          <option value="">All categories</option>
          {cats.map((c) => <option key={c} value={c}>{c}</option>)}
        </select>
        <select className="chip" value={level} onChange={(e) => setLevel(e.target.value)} aria-label="Level">
          <option value="">All levels</option>
          <option value="beginner">Beginner</option>
          <option value="intermediate">Intermediate</option>
          <option value="advanced">Advanced</option>
        </select>
      </div>
      {error && <p className="sub">Could not load the list. The server may be waking up, try again in a minute.</p>}
      {!all && !error && <p className="sub">Loading…</p>}
      {all && shown.length === 0 && <p className="sub">No repos match. Try a shorter search.</p>}
      <div className="repo-grid">{shown.map((r) => <RepoCard key={`${r.owner}/${r.name}`} r={r} />)}</div>
      <p className="sub small" style={{ marginTop: 18 }}>Stars and license were checked on GitHub when the list was last updated. Always read the license before reusing code.</p>
    </div>
  );
}
