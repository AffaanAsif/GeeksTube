"use client";

import { useEffect, useState } from "react";
import type { ReactNode } from "react";
import { LANGS, type Lang } from "@/lib/lab";

const KW: Record<Lang, string> = {
  python: "def return for in if elif else import as assert class not and or None True False while lambda",
  javascript: "function return for let const if else of class new null true false while this var",
  cpp: "int void bool return for if else auto const class struct new nullptr true false while using namespace double size_t char",
  rust: "fn let mut return for in if else impl struct pub self Some None true false while use bool usize f64 i32",
};
const RE_PY = /(#.*)|("(?:[^"\\]|\\.)*"|'(?:[^'\\]|\\.)*')|(\b\d+(?:\.\d+)?\b)|([A-Za-z_]\w*)(\()?|(\s+|.)/g;
const RE_C = /(\/\/.*)|("(?:[^"\\]|\\.)*"|'(?:[^'\\]|\\.)*')|(\b\d+(?:\.\d+)?\b)|([A-Za-z_]\w*)(\()?|(\s+|.)/g;

// Tiny syntax colouring: enough to make the code readable, not a full parser.
export function hl(text: string, lang: Lang): ReactNode[] {
  const kw = new Set(KW[lang].split(" "));
  const out: ReactNode[] = [];
  let i = 0;
  for (const m of text.matchAll(lang === "python" ? RE_PY : RE_C)) {
    const [all, com, str, num, id, paren] = m;
    let cls = "";
    if (com) cls = "lab-c";
    else if (str) cls = "lab-s";
    else if (num) cls = "lab-n";
    else if (id) cls = kw.has(id) ? "lab-k" : paren ? "lab-f" : "";
    out.push(cls ? <span key={i++} className={cls}>{all}</span> : all);
  }
  return out;
}

export function useLang(): [Lang, (l: Lang) => void] {
  const [lang, setL] = useState<Lang>("python");
  useEffect(() => {
    try {
      const v = localStorage.getItem("gt-lab-lang") as Lang | null;
      if (v && LANGS.some((l) => l.id === v)) setL(v);
    } catch { /* private mode */ }
  }, []);
  const set = (l: Lang) => {
    setL(l);
    try { localStorage.setItem("gt-lab-lang", l); } catch { /* private mode */ }
  };
  return [lang, set];
}

export function useStepper(total: number, initial = 0) {
  const [step, setStep] = useState(initial);
  const [playing, setPlaying] = useState(false);
  const [speed, setSpeed] = useState(1);
  const last = Math.max(0, total - 1);
  const s = Math.min(step, last);
  useEffect(() => {
    if (playing && s >= last) setPlaying(false);
  }, [playing, s, last]);
  useEffect(() => {
    if (!playing) return;
    const t = setInterval(() => setStep((x) => Math.min(x + 1, last)), 1300 / speed);
    return () => clearInterval(t);
  }, [playing, speed, last]);
  return {
    step: s,
    last,
    playing,
    speed,
    setSpeed,
    go: (n: number) => setStep(Math.max(0, n)),
    next: () => setStep(Math.min(s + 1, last)),
    prev: () => setStep(Math.max(s - 1, 0)),
    toggle: () => {
      if (!playing && s >= last) setStep(0);
      setPlaying((p) => !p);
    },
    stop: () => setPlaying(false),
  };
}
export type Stepper = ReturnType<typeof useStepper>;

export function LangTabs({ lang, onChange }: { lang: Lang; onChange: (l: Lang) => void }) {
  return (
    <div className="lab-langs" role="tablist" aria-label="Code language">
      <span className="lab-langs-l">Same lesson in</span>
      {LANGS.map((l) => (
        <button key={l.id} role="tab" aria-selected={l.id === lang} className={`lab-lang${l.id === lang ? " on" : ""}`} onClick={() => onChange(l.id)}>
          <i style={{ background: l.dot }} />
          {l.label}
        </button>
      ))}
    </div>
  );
}

export type Line = { key: string; text: string };

export function CodePanel({ lang, file, lines, active, bad, children }: { lang: Lang; file: string; lines: Line[]; active: string; bad?: boolean; children?: ReactNode }) {
  const label = LANGS.find((l) => l.id === lang)?.label ?? "";
  return (
    <section className="lab-pane lab-code" aria-label="Code">
      <div className="lab-ph"><b>{file}</b><span className="lab-tag">{label}</span></div>
      <pre className="lab-lines">
        {lines.map((l, i) => (
          <div key={i} className={`lab-ln${l.key && l.key === active ? (bad ? " bad" : " on") : ""}`}>
            <span className="lab-no">{i + 1}</span>
            <code>{l.text ? hl(l.text, lang) : " "}</code>
          </div>
        ))}
      </pre>
      {children && <div className="lab-extra">{children}</div>}
    </section>
  );
}

export function Message({ step, total, children }: { step: number; total: number; children: ReactNode }) {
  return (
    <div className="lab-msg" aria-live="polite">
      <small>Step {step + 1} of {total}</small>
      <p>{children}</p>
    </div>
  );
}

export function Controls({ st, extra }: { st: Stepper; extra?: ReactNode }) {
  return (
    <div className="lab-ctl">
      <button className="lab-round" onClick={st.prev} aria-label="Previous step" disabled={st.step === 0}>‹</button>
      <button className="lab-play" onClick={st.toggle}>{st.playing ? "Pause" : st.step >= st.last ? "Replay" : "Play"}</button>
      <button className="lab-round" onClick={st.next} aria-label="Next step" disabled={st.step >= st.last}>›</button>
      <input type="range" aria-label="Step" min={0} max={st.last} value={st.step} onChange={(e) => { st.stop(); st.go(parseInt(e.target.value, 10)); }} />
      <label className="lab-speed">Speed
        <select value={st.speed} onChange={(e) => st.setSpeed(parseFloat(e.target.value))}>
          <option value={0.5}>0.5x</option>
          <option value={1}>1x</option>
          <option value={2}>2x</option>
        </select>
      </label>
      {extra}
    </div>
  );
}

export function Costs({ items }: { items: { op: string; big: string; text: string }[] }) {
  return (
    <div className="lab-costs">
      {items.map((c) => (
        <div key={c.op} className="lab-cost">
          <span>{c.op}</span>
          <b>{c.big}</b>
          <p>{c.text}</p>
        </div>
      ))}
    </div>
  );
}
