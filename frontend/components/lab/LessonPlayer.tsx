"use client";

import Link from "next/link";
import { useEffect, useMemo, useRef, useState } from "react";
import type { Lang } from "@/lib/lab";
import type { LabFrame, LabLesson, LabValue } from "@/lib/lablesson";
import { hl } from "./kit";
import LabPicture, { type VarState } from "./LabPicture";

const LANG: Record<string, [Lang, string, string]> = {
  python: ["python", "Python", "py"], js: ["javascript", "JavaScript", "js"], ts: ["javascript", "TypeScript", "ts"],
  cpp: ["cpp", "C++", "cpp"], rust: ["rust", "Rust", "rs"],
};
type Nav = { slug: string; title: string } | null;

// Turns the stored changes into the full set of variables at every step.
function unfold(frames: LabFrame[]): VarState[] {
  let cur: Record<string, LabValue> = {};
  return frames.map((f) => {
    cur = { ...cur };
    for (const k of f.x ?? []) delete cur[k];
    Object.assign(cur, f.v ?? {});
    return cur;
  });
}

// "Your turn": stop at every fourth yes/no line, starting with the second (or the only one).
function questionSteps(frames: LabFrame[]): Set<number> {
  const all = frames.flatMap((f, i) => (f.c === undefined ? [] : [i]));
  return new Set(all.length === 1 ? all : all.filter((_, k) => k % 4 === 1));
}

export default function LessonPlayer({ lesson, prev, next }: { lesson: LabLesson; prev: Nav; next: Nav }) {
  const F = lesson.f;
  const last = F.length - 1;
  const states = useMemo(() => unfold(F), [F]);
  const asks = useMemo(() => questionSteps(F), [F]);
  const [step, setStep] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [speed, setSpeed] = useState(1);
  const [quiz, setQuiz] = useState(true);
  const [answers, setAnswers] = useState<Record<number, boolean>>({});
  const codeRef = useRef<HTMLDivElement>(null);
  const [lang, label, ext] = LANG[lesson.lang] ?? LANG.python;
  const f = F[step];
  const waiting = quiz && asks.has(step) && !(step in answers);
  const cond = lesson.cond[String(f.l)];

  useEffect(() => { try { if (localStorage.getItem("gt-lab-quiz") === "0") setQuiz(false); } catch { /* private mode */ } }, []);
  useEffect(() => {
    if (!playing || waiting) return;
    if (step >= last) { setPlaying(false); return; }
    const t = setTimeout(() => setStep((s) => Math.min(s + 1, last)), Math.min(4200, 900 + f.m.length * 26) / speed);
    return () => clearTimeout(t);
  }, [playing, waiting, step, last, speed, f.m.length]);
  // Keep the running line in view inside the code box only, never scrolling the page.
  useEffect(() => {
    const box = codeRef.current, ln = box?.querySelector<HTMLElement>(".lp-ln.on");
    if (!box || !ln) return;
    const top = ln.offsetTop - box.offsetTop;
    if (top < box.scrollTop + 20 || top > box.scrollTop + box.clientHeight - 60) box.scrollTo({ top: top - box.clientHeight / 2 });
  }, [step]);
  useEffect(() => {
    if (step !== last) return;
    try {
      const done = new Set<string>(JSON.parse(localStorage.getItem("gt-lab-done") || "[]"));
      done.add(lesson.slug);
      localStorage.setItem("gt-lab-done", JSON.stringify([...done]));
    } catch { /* private mode */ }
  }, [step, last, lesson.slug]);

  const go = (n: number) => { setPlaying(false); setStep(Math.max(0, Math.min(last, n))); };
  const nextStep = () => { if (!waiting) go(step + 1); };
  function toggleQuiz() {
    setQuiz(!quiz);
    try { localStorage.setItem("gt-lab-quiz", quiz ? "0" : "1"); } catch { /* private mode */ }
  }
  function keys(e: React.KeyboardEvent) {
    if ((e.target as HTMLElement).closest("input, select")) return;
    if (e.key === "ArrowRight") { e.preventDefault(); nextStep(); }
    if (e.key === "ArrowLeft") { e.preventDefault(); go(step - 1); }
  }
  const changed = Object.entries(f.v ?? {}).flatMap(([k, v]) => (v.t === "s" ? [`${k} = ${v.v}`] : [])).slice(0, 2).join(", ");
  const right = answers[step] === (f.c === 1);

  return (
    <div className="lp" onKeyDown={keys}>
      <div className="lp-main">
        <section className="lp-code" aria-label="Code">
          <div className="lp-lines" ref={codeRef} tabIndex={0} aria-label={`${lesson.slug}.${ext}`}>
            <div className="lp-in">
              {lesson.code.map((text, i) => {
                const on = i + 1 === f.l;
                return (
                  <div key={i} className={`lp-ln${on ? " on" : ""}`}>
                    <span className="lp-no">{i + 1}</span>
                    <code>{text ? hl(text, lang) : " "}</code>
                    {on && !waiting && (f.c !== undefined || f.r !== undefined || changed) && (
                      <span className="lp-val">{f.c !== undefined ? (f.c ? "true" : "false") : f.r ?? changed}</span>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
          <div className="lp-about">
            <p><b>The idea.</b> {lesson.idea}</p>
            {lesson.cost.length > 0 && <p className="lp-cost"><span>Time <b>{lesson.cost[0]}</b></span>{lesson.cost[1] && <span>Memory <b>{lesson.cost[1]}</b></span>}</p>}
            <p className="lp-lang">{label}{lesson.call && <> · runs <code>{lesson.call}</code></>}</p>
          </div>
        </section>
        <section className="lp-pic" aria-label="Picture">
          <LabPicture vars={states[step]} before={step ? states[step - 1] : {}} frame={f} ptr={lesson.ptr} />
        </section>
      </div>

      <div className="lp-bar">
        <div className="lp-say" aria-live="polite">
          {waiting ? (
            <div className="lp-ask">
              <p>Your turn. Is <code>{cond}</code> true here?</p>
              <div>
                <button onClick={() => setAnswers({ ...answers, [step]: true })}>Yes</button>
                <button onClick={() => setAnswers({ ...answers, [step]: false })}>No</button>
              </div>
            </div>
          ) : (
            <p>{quiz && step in answers && <b className="lp-verdict">{right ? "Right." : "Not quite."}</b>}{" "}{f.m}</p>
          )}
        </div>
        <div className="lp-ctl">
          <button className="lp-round" onClick={() => go(step - 1)} disabled={step === 0} aria-label="Previous step">‹</button>
          <button className="lp-play" onClick={() => { if (step >= last) { setStep(0); setAnswers({}); setPlaying(true); } else setPlaying(!playing); }}>
            {playing ? "Pause" : step >= last ? "Again" : "Play"}
          </button>
          <button className="lp-round" onClick={nextStep} disabled={step >= last || waiting} aria-label="Next step">›</button>
          <input type="range" min={0} max={last} value={step} onChange={(e) => go(Number(e.target.value))} aria-label="Step" style={{ ["--p" as string]: `${(step / Math.max(1, last)) * 100}%` }} />
          <span className="lp-count">{step + 1} / {F.length}</span>
          <label className="lp-speed"><span className="sr-only">Speed</span>
            <select value={speed} onChange={(e) => setSpeed(Number(e.target.value))}><option value={0.5}>0.5x</option><option value={1}>1x</option><option value={2}>2x</option></select>
          </label>
          {asks.size > 0 && <button className={`lp-quiz${quiz ? " on" : ""}`} aria-pressed={quiz} onClick={toggleQuiz}>Quiz {quiz ? "on" : "off"}</button>}
        </div>
      </div>

      <nav className="lp-nav" aria-label="More lessons">
        {prev ? <Link href={`/lab/${prev.slug}`}><small>Previous</small>{prev.title}</Link> : <span />}
        {next ? <Link href={`/lab/${next.slug}`} className="r"><small>Next</small>{next.title}</Link> : <span />}
      </nav>
    </div>
  );
}
