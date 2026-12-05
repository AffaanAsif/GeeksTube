import type { Resource } from "@/lib/types";

export function ResourceList({ items, empty }: { items: Resource[]; empty: string }) {
  if (items.length === 0) {
    return <div className="empty"><h2>{empty}</h2></div>;
  }
  return (
    <ul className="reslist">
      {items.map((r) => (
        <li key={r.url} className="res">
          <span className={`kind ${r.kind}`}>{r.kind === "paper" ? "Paper" : "Article"} · {r.source}</span>
          <h3><a href={r.url} target="_blank" rel="noopener noreferrer">{r.title}</a></h3>
          <p className="sub small">
            {[r.authors.filter(Boolean).slice(0, 3).join(", "), r.year, r.citations > 0 && r.kind === "paper" ? `${r.citations.toLocaleString()} citations` : ""]
              .filter(Boolean)
              .join(" · ")}
          </p>
          {r.summary && <p className="sub ressum">{r.summary}</p>}
          <div className="reslinks">
            <a href={r.url} target="_blank" rel="noopener noreferrer">Open</a>
            {r.pdf_url && <a href={r.pdf_url} target="_blank" rel="noopener noreferrer">Free PDF</a>}
          </div>
        </li>
      ))}
    </ul>
  );
}
