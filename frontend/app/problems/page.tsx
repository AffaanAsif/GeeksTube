"use client";

import { Suspense, useEffect, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import Link from "next/link";
import { GridSkeleton } from "@/components/VideoCard";
import { getProblems, type Problem } from "@/lib/api";

const EXAMPLES = ["git undo last commit", "docker permission denied", "python list index out of range", "react useEffect infinite loop", "CORS error fetch", "nginx 502 bad gateway", "sql join duplicate rows"];

function Problems() {
  const sp = useSearchParams();
  const router = useRouter();
  const q = (sp.get("q") ?? "").trim();
  const [input, setInput] = useState(q);
  const [items, setItems] = useState<Problem[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [kind, setKind] = useState<"all" | "qa" | "issue">("all");

  useEffect(() => {
    setInput(q);
    if (q.length < 3) { setItems(null); return; }
    let cancelled = false;
    setItems(null); setError(null); setKind("all");
    getProblems(q).then((d) => !cancelled && setItems(d.items)).catch((e: Error) => !cancelled && setError(e.message));
    return () => { cancelled = true; };
  }, [q]);

  const shown = (items ?? []).filter((i) => kind === "all" || i.kind === kind);

  return (
    <>
      <div className="section-head"><h2>Solve a problem</h2><span>Solved questions from Stack Overflow, Stack Exchange and GitHub</span></div>
      <form onSubmit={(e) => { e.preventDefault(); if (input.trim().length >= 3) router.push(`/problems?q=${encodeURIComponent(input.trim())}`); }}
            style={{ display: "flex", gap: 8, marginBottom: 12, flexWrap: "wrap" }}>
        <input aria-label="Describe your problem" className="pill" style={{ minWidth: 300, flex: 1 }} value={input} onChange={(e) => setInput(e.target.value)} placeholder="Paste an error message or describe the problem" />
        <button className="pill on" type="submit">Find solutions</button>
      </form>
      {q.length < 3 && (
        <div className="chips">
          {EXAMPLES.map((x) => <button key={x} className="chip" onClick={() => router.push(`/problems?q=${encodeURIComponent(x)}`)}>{x}</button>)}
        </div>
      )}
      {error && <div className="empty"><h2>Something went wrong</h2><p className="error">{error}</p></div>}
      {q.length >= 3 && !items && !error && <GridSkeleton n={3} />}
      {items && (
        <div className="chips">
          {(["all", "qa", "issue"] as const).map((k) => (
            <button key={k} className={`chip${k === kind ? " on" : ""}`} onClick={() => setKind(k)}>
              {k === "all" ? "Everything" : k === "qa" ? "Solved questions" : "GitHub issues"}
            </button>
          ))}
          <Link className="chip" href={`/results?q=${encodeURIComponent(q)}`}>Watch videos about this</Link>
        </div>
      )}
      {items && shown.length === 0 && <div className="empty"><h2>No solved questions found</h2><p>Try fewer words, or the main error message only.</p></div>}
      {shown.map((i, n) => (
        <article className="ev" key={i.url + n} style={{ marginBottom: 12 }}>
          <div className="ev-top"><span className="ev-src">{i.site}</span><span>{i.kind === "qa" ? `${i.score} votes · ${i.answers} answers` : `${i.answers} comments · ${i.score} reactions`}</span></div>
          <h3 style={{ margin: "4px 0 6px", fontSize: 16 }}><a href={i.url} target="_blank" rel="noreferrer">{i.title}</a></h3>
          {i.answer && <pre className="answer">{i.answer}</pre>}
          <div style={{ display: "flex", gap: 8, flexWrap: "wrap", alignItems: "center" }}>
            {i.tags.map((t) => <span key={t} className="badge-level">{t}</span>)}
            <Link className="evidence" href={`/results?q=${encodeURIComponent(i.title)}`}>Find videos for this</Link>
            <a className="evidence" href={i.url} target="_blank" rel="noreferrer">Read the full thread</a>
          </div>
        </article>
      ))}
    </>
  );
}

export default function ProblemsPage() {
  return <Suspense fallback={null}><Problems /></Suspense>;
}
