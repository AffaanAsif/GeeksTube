"use client";

import Link from "next/link";
import { useState } from "react";
import { CATEGORIES, LANGS, LESSONS, SOON, type Category } from "@/lib/lab";
import { useLang } from "./kit";

function Thumb({ kind }: { kind: "list" | "bars" | "fit" | "tests" }) {
  if (kind === "list") {
    return (
      <div className="lab-mini mono">
        {[10, 20, 30].map((v) => <span key={v} className="lab-mini-row"><b>{v}</b><i>→</i></span>)}
        <em>null</em>
      </div>
    );
  }
  if (kind === "bars") {
    return (
      <div className="lab-mini-bars" aria-hidden="true">
        {[44, 82, 58, 108, 34, 92, 70].map((h, i) => <i key={i} className={i === 3 ? "hot" : ""} style={{ height: h }} />)}
      </div>
    );
  }
  if (kind === "fit") {
    const pts = [[14, 96], [30, 100], [46, 84], [62, 86], [78, 70], [94, 74], [110, 58], [126, 50], [142, 52], [158, 36], [174, 38], [190, 24]];
    return (
      <svg viewBox="0 0 210 130" className="lab-mini-fit" aria-hidden="true">
        <line x1="10" y1="118" x2="204" y2="118" className="axis" />
        <line x1="10" y1="8" x2="10" y2="118" className="axis" />
        {pts.map(([x, y], i) => <circle key={i} cx={x} cy={y} r="3.4" className="pt" />)}
        <line x1="12" y1="104" x2="200" y2="22" className="model" />
      </svg>
    );
  }
  return (
    <div className="lab-mini-tests mono" aria-hidden="true">
      {[["test_simple", true], ["test_spaces", false], ["test_empty", true]].map(([n, ok]) => (
        <span key={n as string} className={ok ? "" : "bad"}><i />{n as string}</span>
      ))}
    </div>
  );
}

export default function LabHome() {
  const [cat, setCat] = useState<Category | "All">("All");
  const [lang, setLang] = useLang();
  const list = LESSONS.filter((l) => cat === "All" || l.category === cat);
  return (
    <>
      <div className="lab-hero">
        <div>
          <span className="lab-new">New · Visual Lab</span>
          <h1>See the code. Watch it run.</h1>
          <p>Pick a language, step through the code one line at a time, and the picture changes with it. Data structures, algorithms, machine learning and unit tests, in the language you use.</p>
          <div className="lab-hero-btns">
            <Link href="/lab/linked-list" className="lab-play">Try the linked list lesson</Link>
            <Link href="/lab/unit-tests" className="lab-pill">Try unit tests</Link>
          </div>
        </div>
        <div className="lab-hero-demo" aria-hidden="true">
          <div className="mono">
            <p>let a = [5, 2, 8]</p>
            <p className="on">sort(a)</p>
            <p className="c">// [2, 5, 8]</p>
          </div>
          <div className="lab-mini-bars small"><i style={{ height: 40 }} /><i className="hot" style={{ height: 78 }} /><i style={{ height: 100 }} /></div>
        </div>
      </div>

      <div className="chips" aria-label="Show code in">
        <span className="lab-chips-l">Show code in</span>
        {LANGS.map((l) => (
          <button key={l.id} className={`chip${lang === l.id ? " on" : ""}`} onClick={() => setLang(l.id)}>
            <i className="lab-dot" style={{ background: l.dot }} />{l.label}
          </button>
        ))}
      </div>
      <div className="chips" aria-label="Topic">
        <button className={`chip${cat === "All" ? " on" : ""}`} onClick={() => setCat("All")}>All</button>
        {CATEGORIES.map((c) => <button key={c} className={`chip${cat === c ? " on" : ""}`} onClick={() => setCat(c)}>{c}</button>)}
        <span className="lab-count">{list.length} visual {list.length === 1 ? "lesson" : "lessons"}</span>
      </div>

      <div className="lab-grid">
        {list.map((l) => (
          <Link key={l.slug} href={`/lab/${l.slug}`} className="lab-card">
            <div className="lab-thumb">
              <Thumb kind={l.thumb} />
              <span className="lab-badge tl">{l.category === "Machine learning" || l.category === "Unit tests" ? l.category : "Code + visual"}</span>
              <span className="lab-badge br">{l.steps}</span>
              <span className="lab-langs-badge">{LANGS.map((x) => <b key={x.id}>{x.id === "javascript" ? "JS" : x.id === "python" ? "PY" : x.id === "cpp" ? "C++" : "RS"}</b>)}</span>
            </div>
            <h2>{l.title}</h2>
            <p className="sub">{l.category} · {l.level}</p>
            <p className="lab-hint">{l.hint}</p>
          </Link>
        ))}
      </div>

      {cat === "All" && (
        <>
          <h2 className="lab-soon-h">Coming next</h2>
          <ul className="lab-soon">
            {SOON.map((s) => <li key={s.title}><b>{s.title}</b><span>{s.category}</span></li>)}
          </ul>
        </>
      )}
    </>
  );
}
