"use client";

import Link from "next/link";
import { useEffect, useMemo, useRef, useState } from "react";
import { CONCEPTS, CONCEPT_CATS } from "@/lib/labconcepts";
import { LAB_TOPICS } from "@/lib/labtopics";

const CODE: Record<string, string[]> = {
  Python: ["def bubble_sort(a):", "  n = len(a)", "  for i in range(n):", "    for j in range(n - i - 1):", "      if a[j] > a[j + 1]:", "        a[j], a[j + 1] = a[j + 1], a[j]", "  return a"],
  "C++": ["void bubbleSort(vector<int>& a) {", "  int n = a.size();", "  for (int i = 0; i < n; i++)", "    for (int j = 0; j < n - i - 1; j++)", "      if (a[j] > a[j + 1])", "        swap(a[j], a[j + 1]);", "}"],
  Rust: ["fn bubble_sort(a: &mut Vec<i32>) {", "  let n = a.len();", "  for i in 0..n {", "    for j in 0..n - i - 1 {", "      if a[j] > a[j + 1] {", "        a.swap(j, j + 1);", "}}}}"],
  JavaScript: ["function bubbleSort(a) {", "  const n = a.length;", "  for (let i = 0; i < n; i++)", "    for (let j = 0; j < n - i - 1; j++)", "      if (a[j] > a[j + 1])", "        [a[j], a[j+1]] = [a[j+1], a[j]];", "  return a; }"],
};
const NAMES = Object.keys(CODE);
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
  const [lang, setLang] = useState(0);
  const hero = useRef<HTMLElement>(null);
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
  useEffect(() => {
    const t = setInterval(() => setLang((l) => (l + 1) % NAMES.length), 3600);
    return () => clearInterval(t);
  }, []);
  // The terminal and the big words behind it tilt a little toward the pointer.
  function tilt(e: React.PointerEvent) {
    const el = hero.current;
    if (!el) return;
    const r = el.getBoundingClientRect();
    const x = (e.clientX - r.left) / r.width - 0.5;
    const y = (e.clientY - r.top) / r.height - 0.5;
    el.style.setProperty("--rx", `${(-y * 8).toFixed(2)}deg`);
    el.style.setProperty("--ry", `${(x * 12).toFixed(2)}deg`);
  }
  const s = seq[Math.min(i, seq.length - 1)];
  const lines = CODE[NAMES[lang]];
  const file = ["bubble_sort.py", "bubble_sort.cpp", "bubble_sort.rs", "bubbleSort.js"][lang];

  return (
    <div className="ls">
      <section className="ls-hero" ref={hero} onPointerMove={tilt}>
        <div className="ls-bg3d" aria-hidden="true">
          <span>Code,</span>
          <span>in motion.</span>
        </div>
        <h1 className="sr-only">Visual Lab: an algorithm visualizer that runs real code</h1>
        <div className="ls-term" aria-hidden="true">
          <div className="ls-bar">
            <span className="ls-dots"><i /><i /><i /></span>
            <span className="ls-file">{file}</span>
            <span className="ls-tabs">{NAMES.map((n, k) => <em key={n} className={k === lang ? "on" : ""}>{n}</em>)}</span>
          </div>
          <div className="ls-split">
            <pre className="ls-code">
              {lines.map((l, k) => <div key={k} className={k === s.line && !s.done && i > 0 ? "hl" : ""}><u>{k + 1}</u>{l}</div>)}
            </pre>
            <div className="ls-vis">
              {s.a.map((v, k) => (
                <i key={k} className={s.done ? "done" : k === s.j || k === s.j + 1 ? (s.swap ? "swap" : "cmp") : ""} style={{ height: v * 18 + 8 }}><b>{v}</b></i>
              ))}
            </div>
          </div>
          <div className="ls-foot"><span>$ {s.done ? "sorted" : s.swap ? "swap" : i === 0 ? "ready" : "compare"}</span><span>step {Math.min(i, seq.length - 1)} / {seq.length - 1}</span></div>
        </div>
        <div className="ls-under">
          <p>Scroll through a real program, press Execute, and see what every line does.</p>
          <div className="ls-btns">
            <Link href={`/lab/${slugs[0]}`} className="ls-go">Start with Two sum →</Link>
            <a href="#index" className="ls-go">See all {CONCEPTS.length} lessons ↓</a>
          </div>
        </div>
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
        <p className="ls-lead">{CONCEPTS.length} lessons. Each one runs a real program step by step. Search, or pick a topic.{done.size > 0 && ` You have finished ${done.size}.`}</p>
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
