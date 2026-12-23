"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";

const CODE: Record<string, string[]> = {
  Python: ["for i in range(n):", "  for j in range(n - i - 1):", "    if a[j] > a[j + 1]:", "      a[j], a[j + 1] = a[j + 1], a[j]"],
  "C++": ["for (int i = 0; i < n; i++)", "  for (int j = 0; j < n - i - 1; j++)", "    if (a[j] > a[j + 1])", "      std::swap(a[j], a[j + 1]);"],
  Rust: ["for i in 0..n {", "  for j in 0..n - i - 1 {", "    if a[j] > a[j + 1] {", "      a.swap(j, j + 1);"],
  JavaScript: ["for (let i = 0; i < n; i++) {", "  for (let j = 0; j < n - i - 1; j++) {", "    if (a[j] > a[j + 1])", "      [a[j], a[j+1]] = [a[j+1], a[j]];"],
};
const NAMES = Object.keys(CODE);
const START = [5, 2, 8, 1, 9, 3, 7, 4];

type Step = { a: number[]; j: number; line: number; swap: boolean; done: boolean };
function steps(): Step[] {
  const a = [...START];
  const out: Step[] = [{ a: [...a], j: -1, line: 0, swap: false, done: false }];
  for (let i = 0; i < a.length; i++) {
    for (let j = 0; j < a.length - i - 1; j++) {
      out.push({ a: [...a], j, line: 2, swap: false, done: false });
      if (a[j] > a[j + 1]) { [a[j], a[j + 1]] = [a[j + 1], a[j]]; out.push({ a: [...a], j, line: 3, swap: true, done: false }); }
    }
  }
  out.push({ a: [...a], j: -1, line: 0, swap: false, done: true });
  return out;
}

const CONCEPTS = ("Binary search|Bubble sort|Quick sort|Merge sort|Heap sort|Linked list|Stack|Queue|Hash table|Binary tree|AVL tree|Trie|Graph BFS|Graph DFS|Dijkstra|A* search|Union find|Dynamic programming|Knapsack|Recursion|Call stack|Pointers|Stack vs heap|Memory leak|Garbage collection|Closures|Promises|Event loop|Async await|Generators|Decorators|Iterators|Lifetimes|Borrow checker|Ownership|Traits|Templates|Smart pointers|Race condition|Mutex|Deadlock|Threads|Scheduler|Virtual memory|Paging|TCP handshake|HTTP request|DNS lookup|TLS handshake|WebSockets|SQL join|Indexes|B-tree|Transactions|Caching|Load balancer|Rate limiter|Sharding|Gradient descent|Backpropagation|Neural network|Convolution|Attention|Tokenizer|Embeddings|Overfitting|K-means|Decision tree|Linear regression|Bayes rule|Git branches|Git rebase|Merge conflict|Unit tests|Mocking|Docker layers|Big O|Bit manipulation|Two pointers|Sliding window|Backtracking|Topological sort|Bloom filter|LRU cache|Skip list|Regex engine|Parser|Type inference|Floating point|Unicode|Hashing|JWT|Cache lines|Fourier transform|Markov chain").split("|");

const LEARN = [
  { k: "list", t: "Linked list", c: "Data structures", d: "Add, insert and delete nodes and watch every pointer move." },
  { k: "bars", t: "Sorting", c: "Algorithms", d: "Bubble, selection and insertion sort as bars that swap." },
  { k: "fit", t: "Gradient descent", c: "Machine learning", d: "A real training loop. The line settles and the loss falls." },
  { k: "test", t: "Unit tests", c: "Testing", d: "Read the failure, fix the function, run the tests again." },
];
const LATER = ["Neural network: a forward pass", "Pointers and memory", "Binary tree: BFS and DFS", "Recursion: the call stack"];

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

export default function ComingSoon() {
  const seq = useMemo(steps, []);
  const [i, setI] = useState(0);
  const [lang, setLang] = useState(0);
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
  const s = seq[Math.min(i, seq.length - 1)];
  const lines = CODE[NAMES[lang]];
  const row = [...CONCEPTS, ...CONCEPTS];
  const row2 = [...CONCEPTS].reverse();

  return (
    <div className="ls">
      <section className="ls-hero">
        <div className="ls-copy">
          <span className="ls-tag"><i />Visual Lab · Coming soon</span>
          <h1>Code, in motion.</h1>
          <p>Step through real programs one line at a time and watch the picture change with them. Pick your language. Change the input. Break it on purpose.</p>
          <div className="ls-btns">
            <Link href="/roadmaps" className="ls-btn">Browse roadmaps</Link>
            <Link href="/courses" className="ls-btn ghost">Free courses</Link>
          </div>
        </div>
        <div className="ls-stage" aria-hidden="true">
          <div className="ls-tabs">{NAMES.map((n, k) => <span key={n} className={k === lang ? "on" : ""}>{n}</span>)}</div>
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
          <div className="ls-foot"><span>{s.done ? "Sorted" : s.swap ? "Swap" : i === 0 ? "Ready" : "Compare"}</span><span>step {Math.min(i, seq.length - 1)} of {seq.length - 1}</span></div>
        </div>
      </section>

      <section className="ls-marquee" aria-label="Concepts you will see">
        <div className="ls-track"><div>{row.map((c, k) => <span key={k}>{c}</span>)}</div></div>
        <div className="ls-track rev"><div>{[...row2, ...row2].map((c, k) => <span key={k}>{c}</span>)}</div></div>
      </section>

      <section className="ls-sec">
        <h2>What you will learn</h2>
        <p className="ls-lead">Four lessons first. Each one runs in Python, C++, Rust and JavaScript.</p>
        <div className="ls-grid">
          {LEARN.map((l) => (
            <article key={l.k} className="ls-card">
              <div className="ls-art"><Mini k={l.k} /></div>
              <p className="ls-cat">{l.c}</p>
              <h3>{l.t}</h3>
              <p>{l.d}</p>
              <span className="ls-soon">Soon</span>
            </article>
          ))}
        </div>
        <ul className="ls-later" aria-label="After that">
          <li>After that</li>
          {LATER.map((t) => <li key={t}>{t}</li>)}
        </ul>
      </section>

      <section className="ls-sec">
        <h2>How a lesson works</h2>
        <ol className="ls-how">
          <li><b>1</b><h3>Pick a language</h3><p>The same lesson in Python, C++, Rust or JavaScript. Switch any time.</p></li>
          <li><b>2</b><h3>Step through it</h3><p>Press play or go one line at a time. The picture changes with every line.</p></li>
          <li><b>3</b><h3>Make it yours</h3><p>Type your own numbers, change the learning rate, break a test and see why it fails.</p></li>
        </ol>
      </section>

      <section className="ls-end">
        <h2>Opening soon.</h2>
        <p>Until then, the roadmaps and free courses are ready.</p>
        <div className="ls-btns" style={{ justifyContent: "center" }}>
          <Link href="/roadmaps" className="ls-btn">Open roadmaps</Link>
          <Link href="/courses" className="ls-btn ghost">See courses</Link>
        </div>
      </section>
    </div>
  );
}
