"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Terminal from "@/components/Terminal";
import type { Topic } from "@/lib/termtopic";
import { TASKS } from "@/lib/termtasks";
import { resetRuntime } from "@/lib/termrt";
import type { Session } from "@/lib/shell";

type UI = { float: boolean; x: number; y: number; w: number; h: number };
const KEY = "gt:term:ui";
const MIN_W = 280, MIN_H = 160;

const fresh = (): UI => ({ float: false, x: 0, y: 0, w: 0, h: 0 });
function load(): UI {
  try {
    const v = JSON.parse(localStorage.getItem(KEY) ?? "null") as Partial<UI> | null;
    if (v) return { ...fresh(), float: !!v.float, x: v.x ?? 0, y: v.y ?? 0, w: v.w ?? 0, h: v.h ?? 0 };
  } catch { /* ignore */ }
  return fresh();
}
function clamp(u: UI): UI {
  if (typeof window === "undefined" || !u.float) return u;
  const w = Math.min(Math.max(u.w, MIN_W), window.innerWidth - 8), h = Math.min(Math.max(u.h, MIN_H), window.innerHeight - 8);
  return { ...u, w, h, x: Math.min(Math.max(u.x, 0), window.innerWidth - Math.min(w, 120)), y: Math.min(Math.max(u.y, 0), window.innerHeight - 40) };
}

/** The frame around the terminal: docked under the video, or floating anywhere you drag it. */
export default function TermDock({ videoId, topic, onClose, onFloat }: { videoId: string; topic: Topic; onClose: () => void; onFloat?: (f: boolean) => void }) {
  const [run, setRun] = useState(0);
  const [ui, setUi] = useState<UI>(fresh);
  const [ready, setReady] = useState(false);
  const wrap = useRef<HTMLDivElement>(null);
  const [done, setDone] = useState<boolean[]>([]);
  const [hintAt, setHintAt] = useState<number | null>(null);
  const [sure, setSure] = useState(false);
  useEffect(() => {
    if (!sure) return;
    const t = setTimeout(() => setSure(false), 3500);
    return () => clearTimeout(t);
  }, [sure]);
  const mode = topic.kind === "terminal" ? topic.mode : "bash";
  const tasks = TASKS[mode];
  const tasksRef = useRef(tasks);
  tasksRef.current = tasks;
  const doneRef = useRef<boolean[]>([]);
  const onRun = useCallback((s: Session, hist: string[]) => {
    const d = tasksRef.current.map((t) => t.done(s, hist));
    doneRef.current = d;
    setDone(d);
  }, []);
  const nextHint = useCallback(() => {
    const i = doneRef.current.findIndex((x) => !x);
    return i < 0 ? "You finished every task. Nice work." : "Hint: " + tasksRef.current[i].hint;
  }, []);
  const count = done.filter(Boolean).length;
  const drag = useRef<null | { kind: "move" | "br" | "r" | "b"; sx: number; sy: number; start: UI; moved: boolean }>(null);

  useEffect(() => { setUi(clamp(load())); setReady(true); }, []);
  useEffect(() => { onFloat?.(ui.float && topic.kind === "terminal"); }, [ui.float, topic.kind, onFloat]);
  useEffect(() => {
    const on = () => setUi((u) => clamp(u));
    window.addEventListener("resize", on);
    return () => window.removeEventListener("resize", on);
  }, []);
  const persist = useCallback((u: UI) => { try { localStorage.setItem(KEY, JSON.stringify(u)); } catch { /* ignore */ } }, []);

  const toFloat = (u: UI): UI => {
    const r = wrap.current?.getBoundingClientRect();
    const w = r ? r.width : Math.min(480, window.innerWidth - 24), h = r ? r.height : Math.min(340, window.innerHeight - 120);
    return { ...u, float: true, w: Math.max(w, MIN_W), h: Math.max(h, MIN_H), x: r ? r.left : window.innerWidth - w - 16, y: r ? r.top : window.innerHeight - h - 16 };
  };
  const toggle = () => setUi((u) => { const n = clamp(u.float ? { ...u, float: false } : toFloat(u)); persist(n); return n; });
  const reset = () => {
    if (topic.kind !== "terminal") return;
    if (!sure) { setSure(true); return; }
    setSure(false);
    if (topic.mode === "python" || topic.mode === "javascript") resetRuntime(topic.mode);
    setDone([]); setHintAt(null);
    try { localStorage.removeItem(`gt:term:${videoId}:${topic.mode === "git" ? "bash" : topic.mode}`); } catch { /* ignore */ }
    setRun((n) => n + 1);
  };

  const down = (kind: "move" | "br" | "r" | "b") => (e: React.PointerEvent) => {
    if (e.button !== 0 && e.pointerType === "mouse") return;
    e.preventDefault();
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
    drag.current = { kind, sx: e.clientX, sy: e.clientY, start: ui, moved: false };
  };
  const move = (e: React.PointerEvent) => {
    const d = drag.current;
    if (!d) return;
    const dx = e.clientX - d.sx, dy = e.clientY - d.sy;
    if (!d.moved && Math.hypot(dx, dy) < 5) return;
    if (!d.moved) { d.moved = true; if (d.kind === "move" && !d.start.float) d.start = toFloat(d.start); }
    const s = d.start;
    if (d.kind === "move") setUi(clamp({ ...s, float: true, x: s.x + dx, y: s.y + dy }));
    else if (s.float) setUi(clamp({ ...s, w: d.kind === "b" ? s.w : s.w + dx, h: d.kind === "r" ? s.h : s.h + dy }));
  };
  const up = () => {
    if (drag.current?.moved) persist(ui);
    drag.current = null;
  };

  if (topic.kind === "lab") {
    return (
      <div className="tm-lab" role="region" aria-label={`Practice ${topic.label}`}>
        <p><b>{topic.message}</b></p>
        <div className="tm-lab-links">
          {topic.links.map((l) => (
            <a key={l.url} className="tm-lab-link" href={l.url} target="_blank" rel="noreferrer"><b>{l.title}</b><span>{l.note}</span></a>
          ))}
        </div>
        <button className="pill" onClick={onClose}>Close</button>
      </div>
    );
  }

  const style = ui.float ? { left: ui.x, top: ui.y, width: ui.w, height: ui.h } : {};
  return (
    <>
      <div ref={wrap} className={`tm-wrap${ui.float ? " float" : ""}`} style={{ ...style, visibility: ready ? "visible" : "hidden" }} onPointerMove={move} onPointerUp={up} onPointerCancel={up}>
        <div className="tm-top">
          <span className="tm-tab tm-grab" onPointerDown={down("move")} title="Drag to move" aria-label="Drag the terminal"><i className="tm-dot" />{topic.label}</span>
          <span className="tm-sp" />
          <button onClick={reset} aria-label="Reset the terminal" title="Start over: clears everything you typed">{sure ? "Click again to reset" : "Reset"}</button>
          <a href={`/terminal?m=${topic.mode}&v=${encodeURIComponent(videoId)}`} target="_blank" rel="noreferrer" aria-label="Open in a new window" title="Open in a new window">Pop out</a>
          <button onClick={toggle} aria-label={ui.float ? "Dock beside the video" : "Float anywhere"} title={ui.float ? "Dock beside the video" : "Float anywhere"}>{ui.float ? "Dock" : "Float"}</button>
          <button onClick={onClose} aria-label="Close terminal">✕</button>
        </div>
        <Terminal key={run} id={videoId} mode={topic.mode} label={topic.label} fontSize={14} onRun={onRun} hint={nextHint} />
        {ui.float && <div className="tm-edge tm-r" onPointerDown={down("r")} />}
        {ui.float && <div className="tm-edge tm-b" onPointerDown={down("b")} />}
        {ui.float && <div className="tm-edge tm-br" onPointerDown={down("br")} aria-label="Resize" />}
      </div>
      {!ui.float && tasks.length > 0 && (
        <section className="tm-tasks" aria-label="Tasks">
          <div className="tm-th"><b>Tasks</b><span>{count} of {tasks.length}</span></div>
          <div className="tm-pb"><i style={{ width: `${(count / tasks.length) * 100}%` }} /></div>
          <ol>
            {tasks.map((t, i) => {
              const cur = !done[i] && done.slice(0, i).every(Boolean);
              return (
                <li key={i} className={done[i] ? "ok" : cur ? "cur" : ""}>
                  <span className="tm-tick" aria-hidden="true">{done[i] ? "✓" : ""}</span>
                  <span className="tm-tt">{t.text}</span>
                  {!done[i] && cur && (hintAt === i ? <code>{t.hint}</code> : <button onClick={() => setHintAt(i)}>Show hint</button>)}
                </li>
              );
            })}
          </ol>
          {count === tasks.length && <p className="tm-win">All done. Keep experimenting.</p>}
        </section>
      )}
    </>
  );
}
