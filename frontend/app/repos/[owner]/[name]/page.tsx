"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useEffect, useState } from "react";
import { renderMarkdown } from "@/lib/markdown";
import { stars } from "@/components/RepoCard";
import { getRepo } from "@/lib/api";
import type { Repo } from "@/lib/types";

export default function RepoPage() {
  const { owner, name } = useParams<{ owner: string; name: string }>();
  const [repo, setRepo] = useState<Repo | null>(null);
  const [md, setMd] = useState<string | null>(null);
  const [failed, setFailed] = useState(false);
  const [copied, setCopied] = useState("");

  useEffect(() => { getRepo(owner, name).then(setRepo).catch(() => setFailed(true)); }, [owner, name]);
  useEffect(() => {
    if (!repo?.inline) return;
    fetch(`https://raw.githubusercontent.com/${repo.owner}/${repo.name}/${repo.branch}/README.md`)
      .then((r) => (r.ok ? r.text() : Promise.reject()))
      .then(setMd)
      .catch(() => setMd(""));
  }, [repo]);

  if (failed) return <div className="empty"><h2>Repo not found</h2><p><Link href="/repos">All repos</Link></p></div>;
  if (!repo) return <p className="sub">Loading…</p>;

  const gh = `https://github.com/${repo.owner}/${repo.name}`;
  const raw = `https://raw.githubusercontent.com/${repo.owner}/${repo.name}/${repo.branch}/`;
  const copy = (label: string, text: string) => {
    navigator.clipboard?.writeText(text).then(() => { setCopied(label); setTimeout(() => setCopied(""), 1500); }).catch(() => {});
  };
  const fix = (u: string, base: string) => (/^(https?:|mailto:|#|data:)/i.test(u) ? u : base + u.replace(/^\.?\//, ""));

  return (
    <div>
      <p className="sub small"><Link href="/repos">Repos</Link> / {repo.owner}</p>
      <h1 className="road-title">{repo.name}</h1>
      <p className="sub">{repo.why}</p>
      <div className="repo-meta">
        <span>★ {stars(repo.stars)}</span>
        <span className={`badge-level ${repo.level}`}>{repo.level}</span>
        <span>{repo.category}</span>
        <span>License: {repo.license === "NOASSERTION" ? "see GitHub" : repo.license}</span>
      </div>
      <div className="repo-actions">
        <a className="chip" href={gh} target="_blank" rel="noopener noreferrer">Open on GitHub</a>
        <button className="chip" onClick={() => copy("clone", `git clone ${gh}.git`)}>{copied === "clone" ? "Copied" : "Copy git clone command"}</button>
        <button className="chip" onClick={() => copy("link", gh)}>{copied === "link" ? "Copied" : "Copy link"}</button>
        <a className="chip" href={`${gh}/archive/refs/heads/${repo.branch}.zip`}>Download ZIP</a>
      </div>
      <p className="sub small">README by {repo.owner}, shown under the {repo.license} license. All credit goes to the authors. <a href={gh} target="_blank" rel="noopener noreferrer">View the original</a>.</p>
      {md === null && <p className="sub">Loading README…</p>}
      {md === "" && <p className="sub">Could not load the README here. <a href={gh} target="_blank" rel="noopener noreferrer">Read it on GitHub</a>.</p>}
      {md && (
        <article className="readme">
          {renderMarkdown(md, (u, kind) => (kind === "src" ? fix(u, raw) : fix(u, `${gh}/blob/${repo.branch}/`)))}
        </article>
      )}
    </div>
  );
}
