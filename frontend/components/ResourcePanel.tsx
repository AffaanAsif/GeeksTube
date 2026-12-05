"use client";

import { useCallback, useEffect, useState } from "react";
import { ResourceList } from "@/components/ResourceList";
import { getResources } from "@/lib/api";
import type { Resource } from "@/lib/types";

type Sort = "cited" | "new" | "relevance";
const SORTS: { id: Sort; label: string }[] = [
  { id: "cited", label: "Most cited" },
  { id: "new", label: "Newest" },
  { id: "relevance", label: "Best match" },
];

/** Papers or articles for a topic, in pages: keep pressing "Load more" to see everything. */
export function ResourcePanel({ query, kind, onCount }: { query: string; kind: "papers" | "articles"; onCount?: (n: number) => void }) {
  const [items, setItems] = useState<Resource[] | null>(null);
  const [page, setPage] = useState(1);
  const [more, setMore] = useState(false);
  const [busy, setBusy] = useState(false);
  const [sort, setSort] = useState<Sort>("cited");
  const [surveys, setSurveys] = useState(false);

  const load = useCallback(
    (p: number, replace: boolean) => {
      setBusy(true);
      getResources(query, { kind, page: p, sort, surveys })
        .then((r) => {
          const got = kind === "papers" ? r.papers : r.articles;
          setItems((prev) => {
            const base = replace ? [] : prev ?? [];
            const seen = new Set(base.map((x) => x.url));
            const next = [...base, ...got.filter((x) => !seen.has(x.url))];
            onCount?.(next.length);
            return next;
          });
          setMore(kind === "papers" ? !!r.more_papers : !!r.more_articles);
          setPage(p);
        })
        .catch(() => setItems((prev) => prev ?? []))
        .finally(() => setBusy(false));
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [query, kind, sort, surveys],
  );

  useEffect(() => {
    setItems(null);
    load(1, true);
  }, [load]);

  return (
    <div>
      {kind === "papers" && (
        <div className="toolbar">
          {SORTS.map((s) => (
            <button key={s.id} className={`chip${sort === s.id ? " on" : ""}`} onClick={() => setSort(s.id)}>{s.label}</button>
          ))}
          <button className={`chip${surveys ? " on" : ""}`} onClick={() => setSurveys(!surveys)}>Surveys and tutorials only</button>
        </div>
      )}
      {items === null ? <p className="sub">Searching arXiv, OpenAlex and Semantic Scholar…</p> : (
        <ResourceList items={items} empty={kind === "papers" ? "No papers about this topic yet" : "No articles about this topic yet"} />
      )}
      {items !== null && more && (
        <button className="chip more" disabled={busy} onClick={() => load(page + 1, false)}>
          {busy ? "Loading…" : "Load more"}
        </button>
      )}
    </div>
  );
}
