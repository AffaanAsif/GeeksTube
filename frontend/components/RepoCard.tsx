import Link from "next/link";
import type { Repo } from "@/lib/types";

export const stars = (n: number) => (n >= 1000 ? `${(n / 1000).toFixed(n >= 100000 ? 0 : 1)}k` : String(n));

export function RepoCard({ r }: { r: Repo }) {
  const body = (
    <>
      <div>
        <div className="owner">{r.owner}</div>
        <h3>{r.name}</h3>
      </div>
      <p className="sub small" style={{ margin: 0 }}>{r.why}</p>
      <div className="repo-meta">
        <span>★ {stars(r.stars)}</span>
        <span className={`badge-level ${r.level}`}>{r.level}</span>
        <span>{r.category}</span>
        <span>{r.license === "None" ? "No license" : r.license === "NOASSERTION" ? "Custom license" : r.license}</span>
      </div>
    </>
  );
  // Repos without an open license open on GitHub; the rest open a page here with the README.
  return r.inline
    ? <Link className="repo-card" href={`/repos/${r.owner}/${r.name}`}>{body}</Link>
    : <a className="repo-card" href={`https://github.com/${r.owner}/${r.name}`} target="_blank" rel="noopener noreferrer">{body}</a>;
}
