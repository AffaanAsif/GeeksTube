"use client";

import Link from "next/link";
import { useEffect, useMemo, useRef, useState } from "react";
import { CONCEPTS, CONCEPT_CATS } from "@/lib/labconcepts";
import { LAB_TOPICS } from "@/lib/labtopics";

const START = [5, 2, 8, 1, 9, 3, 7, 4];

type Step = { a: number[]; j: number; line: number; swap: boolean; done: boolean };
function steps(): Step[] {
  const a = [...START];
  const out: Step[] = [{ a: [...a], j: -1, line: 0, swap: false, done: false }];
  for (let i = 0; i < a.length; i++) {
    for (let j = 0; j < a.length - i - 1; j++) {
      out.push({ a: [...a], j, line: 4, swap: false, done: false });
      if (a[j] > a[j + 1]) { [a[j], a[j + 1]] = [a[j + 1], a[j]]; out.push({ a: [...a], j, line: 5, swap: true, done: false }); }
    }
  }
  out.push({ a: [...a], j: -1, line: 0, swap: false, done: true });
  return out;
}

const LEARN = [
  { k: "list", s: "linked-list", t: "Linked list", c: "Data structures", d: "Add, insert and delete nodes and watch every pointer move." },
  { k: "bars", s: "sorting", t: "Sorting", c: "Algorithms", d: "Swap neighbours until the bars stand in order." },
  { k: "fit", s: "fit-a-line", t: "Gradient descent", c: "Machine learning", d: "A real training loop. The line settles and the loss falls." },
  { k: "test", s: "unit-tests", t: "Unit tests", c: "Testing", d: "Read the failure, fix the function, run the tests again." },
];

function Mini({ k }: { k: string }) {
  if (k === "list") return (
    <div className="ls-mini ls-list" aria-hidden="true">
      {[10, 20, 30].map((v, i) => <span key={v} style={{ animationDelay: `${i * 0.5}s` }}><b>{v}</b><i>→</i></span>)}
      <em>null</em>
    </div>
  );
  if (k === "bars") return <div className="ls-mini ls-bars" aria-hidden="true">{[40, 76, 52, 96, 30, 84, 62].map((h, i) => <i key={i} style={{ ["--h" as string]: `${h}px`, animationDelay: `${i * 0.18}s` }} />)}</div>;
  if (k === "fit") return (
    <svg className="ls-mini ls-fit" viewBox="0 0 200 110" aria-hidden="true">
      {[[16, 90], [38, 84], [60, 74], [82, 70], [104, 56], [126, 54], [148, 40], [170, 30], [188, 26]].map(([x, y], i) => <circle key={i} cx={x} cy={y} r="3.6" />)}
      <line className="ln" x1="10" y1="96" x2="192" y2="22" />
    </svg>
  );
  return (
    <div className="ls-mini ls-test" aria-hidden="true">
      {["test_simple", "test_spaces", "test_empty"].map((n, i) => <p key={n} style={{ animationDelay: `${i * 0.6}s` }}><i />{n}</p>)}
    </div>
  );
}

export default function LabHub({ slugs }: { slugs: string[] }) {
  const [done, setDone] = useState<Set<string>>(new Set());
  useEffect(() => { try { setDone(new Set(JSON.parse(localStorage.getItem("gt-lab-done") || "[]"))); } catch { /* private mode */ } }, []);
  const seq = useMemo(steps, []);
  const [i, setI] = useState(0);
  const [q, setQ] = useState("");
  const [cat, setCat] = useState("All");
  const [count, setCount] = useState(60);
  const rows = useMemo(() => {
    const t = q.trim().toLowerCase();
    return CONCEPTS.filter((r) => (cat === "All" || r.cat === cat) && (!t || r.title.toLowerCase().includes(t) || r.cat.toLowerCase().includes(t)));
  }, [q, cat]);
  const shown = rows.slice(0, count);
  // The list grows by itself as you scroll, so there is nothing to press.
  const end = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!end.current || count >= rows.length) return;
    const io = new IntersectionObserver((e) => { if (e[0].isIntersecting) setCount((c) => c + 60); }, { rootMargin: "800px" });
    io.observe(end.current);
    return () => io.disconnect();
  }, [count, rows.length]);
  useEffect(() => {
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (reduce) { setI(seq.length - 1); return; }
    const t = setInterval(() => setI((x) => (x >= seq.length + 5 ? 0 : x + 1)), 380);
    return () => clearInterval(t);
  }, [seq.length]);
  const s = seq[Math.min(i, seq.length - 1)];
  return (
    <div className="ls">
      <section className="ls-first">
        <h1>Learn code by watching it run</h1>
        <div className="ls-sort" aria-hidden="true">
          {START.map((v) => {
            const at = s.a.indexOf(v), on = !s.done && (at === s.j || at === s.j + 1);
            return <b key={v} className={s.done ? "done" : on ? "on" : ""} style={{ transform: `translateX(${at * 100}%)` }}><i>{v}</i></b>;
          })}
        </div>
        <p className="phone-only ls-phone">Lessons open on a laptop, desktop, Mac or tablet.</p>
        <p className="ls-cue" aria-hidden="true">Scroll for lessons<i /></p>
      </section>

      <section className="ls-sec">
        <h2>Start with these</h2>
        <div className="ls-grid">
          {LEARN.map((l) => (
            <Link key={l.k} href={`/lab/${l.s}`} className="ls-card">
              <div className="ls-art"><Mini k={l.k} /></div>
              <p className="ls-cat">{l.c}</p>
              <h3>{l.t}</h3>
              <p>{l.d}</p>
            </Link>
          ))}
        </div>
      </section>

      <section className="ls-sec">
        <h2>Browse by topic</h2>
        <ul className="ls-topics">
          {CONCEPT_CATS.map((c) => <li key={c}><Link href={`/lab/topic/${LAB_TOPICS[c].slug}`} prefetch={false}>{c}<span>{CONCEPTS.filter((x) => x.cat === c).length}</span></Link></li>)}
        </ul>
      </section>

      <section className="ls-sec" id="index">
        <h2>Every lesson</h2>
        <div className="ls-find">
          <input value={q} onChange={(e) => { setQ(e.target.value); setCount(60); }} placeholder="Search: binary search, deadlock, attention…" aria-label="Search lessons" />
          <span>{rows.length} lessons</span>
        </div>
        <div className="ls-cats" role="tablist" aria-label="Topic">
          {["All", ...CONCEPT_CATS].map((k) => (
            <button key={k} role="tab" aria-selected={cat === k} className={cat === k ? "on" : ""} onClick={() => { setCat(k); setCount(60); }}>{k}</button>
          ))}
        </div>
        <ol className="ls-list-rows">
          {shown.map((r) => (
            <li key={r.n}><Link href={`/lab/${slugs[r.n - 1]}`} prefetch={false}><span className="n">{String(r.n).padStart(3, "0")}</span><span className="t">{r.title}</span><span className="c">{done.has(slugs[r.n - 1]) ? "Finished" : r.cat}</span></Link></li>
          ))}
          {rows.length === 0 && <li className="none">Nothing matches. Try another word.</li>}
        </ol>
        <div ref={end} aria-hidden="true" />
      </section>
    </div>
  );
}
