"use client";

import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import type { LabFrame, LabLesson, LabValue } from "@/lib/lablesson";
import { hl, type Lang } from "./highlight";
import LabPicture, { type VarState } from "./LabPicture";

const LANG: Record<string, [Lang, string]> = {
  python: ["python", "Python"], js: ["javascript", "JavaScript"], ts: ["javascript", "TypeScript"], cpp: ["cpp", "C++"], rust: ["rust", "Rust"],
};
const useLayout = typeof window === "undefined" ? useEffect : useLayoutEffect;
const WHEEL = 40, SWIPE = 36; // how far to scroll or swipe for one step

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

/*
  How a lesson works: scrolling on the code (or swiping, or the up and down keys) moves the highlighted line. The page itself stays still.
  Execute runs the program from that line and explains it. There are no other controls.
*/
export type CppCode = { code: string[]; at: Record<string, number> };

export default function LessonPlayer({ lesson, cpp }: { lesson: LabLesson; cpp?: CppCode | null }) {
  const F = lesson.f;
  const last = F.length - 1;
  const states = useMemo(() => unfold(F), [F]);
  const longest = useMemo(() => F.reduce((a, f) => (f.m.length > a.length ? f.m : a), ""), [F]);
  const [step, setStep] = useState(0);
  const [ran, setRan] = useState(-1); // the last line that Execute has run
  const [playing, setPlaying] = useState(false);
  const stage = useRef<HTMLDivElement>(null);
  const code = useRef<HTMLDivElement>(null);
  const pic = useRef<HTMLDivElement>(null);
  const [want, setWant] = useState<"own" | "cpp">("own");
  useEffect(() => { try { if (localStorage.getItem("gt-lab-lang") === "cpp") setWant("cpp"); } catch { /* private mode */ } }, []);
  function pick(next: "own" | "cpp") {
    setWant(next);
    try { localStorage.setItem("gt-lab-lang", next); } catch { /* private mode */ }
  }
  const other = !!cpp && want === "cpp"; // the C++ version of a Python lesson is on screen
  const [lang, label] = other ? LANG.cpp : LANG[lesson.lang] ?? LANG.python;
  const f = F[step];
  const lines = other ? cpp.code : lesson.code;
  const at = other ? cpp.at[f.l] : f.l; // the line to light up
  const known = step <= ran;
  const done = ran >= last;
  // Before a line runs: everything known so far, with the exact values this line is about to read.
  const ahead = useMemo(() => {
    const vars = { ...(step ? states[step - 1] : {}) };
    for (const [k, v] of F[step].g ?? []) if (/^\w+$/.test(k) && !/^(\[|\{|\(|node )/.test(v) && (!vars[k] || vars[k].t === "s") && (vars[k] || states[step][k]?.t === "s")) vars[k] = { t: "s", v };
    return vars;
  }, [F, states, step]);
  const ready = useMemo(() => {
    const own = lesson.in.filter(([k]) => states[0][k]);
    return own.length && own.length === lesson.in.length ? Object.fromEntries(own.map(([k]) => [k, states[0][k]])) : null;
  }, [lesson.in, states]);

  const stepRef = useRef(0);
  stepRef.current = step;
  // Moving by hand stops a run. Returns false at either end.
  const move = useCallback((d: number) => {
    const n = stepRef.current + d;
    if (n < 0 || n > last) return false;
    stepRef.current = n;
    setPlaying(false);
    setStep(n);
    return true;
  }, [last]);

  useEffect(() => {
    const main = stage.current;
    if (!main) return;
    let sum = 0, moved = 0, y = 0, rest = 0;
    const onWheel = (e: WheelEvent) => {
      if (e.ctrlKey || Math.abs(e.deltaX) > Math.abs(e.deltaY)) return;
      const d = Math.sign(e.deltaY);
      e.preventDefault(); // the page stays where it is
      const px = e.deltaMode === 1 ? e.deltaY * 16 : e.deltaY;
      if (Math.sign(sum) !== d) sum = 0;
      sum += px;
      if (Math.abs(sum) >= WHEEL && Date.now() - moved > 90) { sum = 0; moved = Date.now(); move(d); }
    };
    const onStart = (e: TouchEvent) => { y = e.touches[0].clientY; rest = 0; };
    const onMove = (e: TouchEvent) => {
      if (e.touches.length > 1) return;
      const now = e.touches[0].clientY, dy = y - now;
      y = now;
      e.preventDefault();
      rest += dy;
      while (Math.abs(rest) >= SWIPE) {
        const d = Math.sign(rest);
        if (!move(d)) { rest = 0; break; }
        rest -= d * SWIPE;
      }
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey || (e.target as HTMLElement).closest?.("input, textarea, select, summary, [contenteditable]")) return;
      const d = e.key === "ArrowDown" || e.key === "ArrowRight" ? 1 : e.key === "ArrowUp" || e.key === "ArrowLeft" ? -1 : 0;
      if (!d) return;
      const r = stage.current!.getBoundingClientRect();
      if (Math.min(r.bottom, window.innerHeight) - Math.max(r.top, 0) < r.height * 0.4) return; // reading further down
      e.preventDefault();
      move(d);
    };
    main.addEventListener("wheel", onWheel, { passive: false });
    main.addEventListener("touchstart", onStart, { passive: true });
    main.addEventListener("touchmove", onMove, { passive: false });
    window.addEventListener("keydown", onKey);
    return () => {
      main.removeEventListener("wheel", onWheel);
      main.removeEventListener("touchstart", onStart);
      main.removeEventListener("touchmove", onMove);
      window.removeEventListener("keydown", onKey);
    };
  }, [last, move]);

  // Running: explain this line, wait long enough to read it, go to the next one.
  useEffect(() => {
    if (!playing) return;
    setRan((r) => Math.max(r, step));
    if (step >= last) { setPlaying(false); return; }
    const t = setTimeout(() => setStep(step + 1), Math.min(4600, 1100 + F[step].m.length * 27));
    return () => clearTimeout(t);
  }, [playing, step, last, F]);
  useEffect(() => {
    if (!done) return;
    try {
      const all = new Set<string>(JSON.parse(localStorage.getItem("gt-lab-done") || "[]"));
      all.add(lesson.slug);
      localStorage.setItem("gt-lab-done", JSON.stringify([...all]));
    } catch { /* private mode */ }
  }, [done, lesson.slug]);

  function execute() {
    if (playing) { setPlaying(false); return; }
    // At the end already (finished, or only moved there)? Then run the whole program from its first line.
    if (done || step >= last) { setRan(-1); setStep(0); }
    setPlaying(true);
  }

  // Pick the largest type at which the whole program fits. If none does, the box follows the running line.
  useLayout(() => {
    const box = code.current;
    if (!box) return;
    const fit = () => {
      const max = box.clientWidth > 560 ? 19 : 15;
      for (let s = max; s >= 11.5; s -= 0.5) {
        box.style.setProperty("--fs", `${s}px`);
        if (box.scrollHeight <= box.clientHeight + 1) break;
      }
    };
    fit();
    const ro = new ResizeObserver(fit);
    ro.observe(box);
    return () => ro.disconnect();
  }, [lesson.slug, other]);
  useEffect(() => {
    const box = code.current, ln = box?.querySelector<HTMLElement>(".lp-ln.on");
    if (!box || !ln || box.scrollHeight <= box.clientHeight + 1) return;
    box.scrollTo({ top: ln.offsetTop - box.offsetTop - box.clientHeight / 2 + ln.offsetHeight / 2, behavior: "smooth" });
  }, [step, other]);
  // Shrink the picture until it fits, and never grow it again within a lesson, so it doesn't jump about.
  const zoom = useRef(0);
  useLayout(() => {
    const box = pic.current, inner = box?.firstElementChild as HTMLElement | null;
    if (!box || !inner) return;
    const most = () => (box.clientWidth > 520 ? 1.3 : 1);
    if (!zoom.current) zoom.current = most();
    // At more than normal size, a row of cells should still stay on one line.
    const split = (el: HTMLElement) => [...el.querySelectorAll<HTMLElement>(".lv-cells")].some((c) => c.firstElementChild!.getBoundingClientRect().bottom < c.lastElementChild!.getBoundingClientRect().bottom - 4);
    const fit = () => {
      const s = getComputedStyle(box), room = box.clientHeight - parseFloat(s.paddingTop) - parseFloat(s.paddingBottom);
      for (; ; zoom.current -= 0.06) {
        inner.style.setProperty("zoom", String(zoom.current));
        if (zoom.current > 1 && split(inner)) continue;
        if (zoom.current <= 0.78 || inner.getBoundingClientRect().height <= room + 1) break;
      }
    };
    fit();
    // Still too tall? Then the box scrolls, and it moves to the part that is changing.
    if (box.scrollHeight > box.clientHeight + 2) {
      const hot = inner.querySelector(".on, .new"), b = box.getBoundingClientRect(), h = hot?.getBoundingClientRect();
      if (h && (h.top < b.top || h.bottom > b.bottom)) box.scrollTop += h.top + h.height / 2 - b.top - b.height / 2;
    }
    let w = box.clientWidth;
    const ro = new ResizeObserver(() => { if (Math.abs(box.clientWidth - w) > 1) { w = box.clientWidth; zoom.current = most(); } fit(); });
    ro.observe(box);
    return () => ro.disconnect();
  }, [step, known]);

  return (
    <>
      <div className="lp" ref={stage}>
          <div className="lp-main">
            <div className="lp-left">
              <div className="lp-langs" role="group" aria-label="Language">
                {cpp ? (
                  <>
                    <button aria-pressed={!other} onClick={() => pick("own")}>Python</button>
                    <button aria-pressed={other} onClick={() => pick("cpp")}>C++</button>
                  </>
                ) : <span>{label}</span>}
              </div>
              <section className="lp-code" aria-label={`${label} code`} ref={code}>
              {lines.map((text, i) => {
                const on = i + 1 === at, lead = text.length - text.trimStart().length;
                return (
                  <div key={i} className={`lp-ln${on ? (known ? " on" : " on ahead") : ""}`}>
                    <span className="lp-no">{i + 1}</span>
                    <code style={{ paddingLeft: `${lead + 2}ch` }}>{text ? hl(text.trimStart(), lang) : " "}</code>
                  </div>
                );
              })}
              </section>
            </div>
            <div className="lp-side">
              <section className="lp-pic" aria-label="Picture" ref={pic}>
                <LabPicture vars={known ? states[step] : step ? ahead : ready ?? {}} before={known && step ? states[step - 1] : {}} frame={known ? f : { l: f.l, m: "", s: f.s }} ptr={lesson.ptr} start={known || step || ready ? undefined : lesson.in} bars={lesson.slug === "sorting" || lesson.cat === "Sorting and searching"} />
              </section>
            </div>
          </div>

          <div className="lp-bar">
            <div className="lp-line" aria-hidden="true"><i style={{ transform: `scaleX(${(step + 1) / F.length})` }} /></div>
            <div className="lp-say" aria-live="polite">
              <p className="ghost" aria-hidden="true">{longest}</p>
              {known && <p>{f.m}{step === last && lesson.out ? <b> Result: {lesson.out}</b> : null}</p>}
            </div>
            <button className="lp-run" onClick={execute}>
              <svg viewBox="0 0 16 16" width="15" height="15" aria-hidden="true">{playing ? <rect x="3" y="3" width="10" height="10" rx="1.5" /> : <path d="M4 2.6v10.8L13.4 8z" />}</svg>
              {playing ? "Stop" : done ? "Execute again" : "Execute"}
            </button>
          </div>
      </div>
    </>
  );
}
