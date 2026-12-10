"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Suspense, useCallback, useEffect, useRef, useState } from "react";
import Terminal from "@/components/Terminal";
import type { Session } from "@/lib/shell";
import { TASKS } from "@/lib/termtasks";
import { resetRuntime } from "@/lib/termrt";
import type { Mode } from "@/lib/termtopic";

const MODES: { id: Mode; label: string }[] = [
  { id: "bash", label: "Linux" },
  { id: "git", label: "Git" },
  { id: "python", label: "Python" },
  { id: "javascript", label: "JavaScript" },
  { id: "sql", label: "SQL" },
];
const EXT: Record<Mode, string> = { bash: "txt", git: "txt", python: "py", javascript: "js", sql: "sql" };

function Page() {
  const sp = useSearchParams();
  const v = sp.get("v") || "free";
  const first = sp.get("m");
  const [mode, setMode] = useState<Mode>(MODES.some((m) => m.id === first) ? (first as Mode) : "bash");
  const [run, setRun] = useState(0);
  const [done, setDone] = useState<boolean[]>([]);
  const [sure, setSure] = useState(false);
  useEffect(() => {
    if (!sure) return;
    const t = setTimeout(() => setSure(false), 3500);
    return () => clearTimeout(t);
  }, [sure]);
  const [hintAt, setHintAt] = useState<number | null>(null);
  const snap = useRef<{ s: Session; hist: string[] } | null>(null);
  const tasks = TASKS[mode];
  const doneRef = useRef<boolean[]>([]);
  const tasksRef = useRef(tasks);
  tasksRef.current = tasks;

  const onRun = useCallback((s: Session, hist: string[]) => {
    snap.current = { s, hist };
    const d = tasksRef.current.map((t) => t.done(s, hist));
    doneRef.current = d;
    setDone(d);
  }, []);
  const nextHint = useCallback(() => {
    const i = doneRef.current.findIndex((x) => !x);
    return i < 0 ? "You finished every task. Nice work." : "Hint: " + tasksRef.current[i].hint;
  }, []);

  function pick(m: Mode) {
    setMode(m); setHintAt(null); setDone([]);
    try { history.replaceState(null, "", `/terminal?m=${m}&v=${encodeURIComponent(v)}`); } catch { /* ignore */ }
  }
  function reset() {
    if (!sure) { setSure(true); return; }
    setSure(false);
    if (mode === "python" || mode === "javascript") resetRuntime(mode);
    setDone([]);
    try { localStorage.removeItem(`gt:term:${v}:${mode === "git" ? "bash" : mode}`); } catch { /* ignore */ }
    setHintAt(null); setRun((n) => n + 1);
  }
  function save() {
    const d = snap.current;
    if (!d) return;
    let text: string;
    if (mode === "bash" || mode === "git") {
      const files = Object.entries(d.s.fs).filter(([k, c]) => c !== null && !k.includes("/.git/")).map(([k, c]) => `=== ${k} ===\n${c}`);
      text = files.join("\n") + "\n\n=== commands ===\n" + d.hist.join("\n") + "\n";
    } else text = d.hist.join("\n") + "\n";
    const a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob([text], { type: "text/plain" }));
    a.download = `practice-${mode}.${EXT[mode]}`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 2000);
  }

  const count = done.filter(Boolean).length;
  const label = MODES.find((m) => m.id === mode)!.label;

  return (
    <div className="tw">
      <header className="tw-bar">
        <Link className="tw-back" href={v === "free" ? "/" : `/watch?v=${encodeURIComponent(v)}`}>← Back</Link>
        <nav className="tw-tabs" aria-label="Language">
          {MODES.map((m) => (
            <button key={m.id} className={m.id === mode ? "on" : ""} onClick={() => pick(m.id)} aria-pressed={m.id === mode}>{m.label}</button>
          ))}
        </nav>
        <div className="tw-actions">
          <button onClick={save}>Save work</button>
          <button onClick={reset} title="Start over: clears everything you typed">{sure ? "Click again to reset" : "Reset"}</button>
        </div>
      </header>
      <div className="tw-body">
        <main className="tw-term">
          <Terminal key={`${mode}-${run}`} id={v} mode={mode} label={label} fontSize={15} onRun={onRun} hint={nextHint} />
        </main>
        <aside className="tw-tasks" aria-label="Tasks">
          <div className="tw-head"><b>Tasks</b><span>{count} of {tasks.length}</span></div>
          <div className="tw-bar2"><i style={{ width: `${tasks.length ? (count / tasks.length) * 100 : 0}%` }} /></div>
          <ol>
            {tasks.map((t, i) => (
              <li key={i} className={done[i] ? "ok" : ""}>
                <span className="tw-tick" aria-hidden="true">{done[i] ? "✓" : i + 1}</span>
                <div>
                  <p>{t.text}</p>
                  {!done[i] && (hintAt === i
                    ? <code>{t.hint}</code>
                    : <button onClick={() => setHintAt(i)}>Show hint</button>)}
                </div>
              </li>
            ))}
          </ol>
          {count === tasks.length && tasks.length > 0 && <p className="tw-win">All done. Keep experimenting, or try another language above.</p>}
          {(mode === "bash" || mode === "git") && <p className="tw-tip">Type <code>hint</code> for a nudge or <code>explain</code> to see what your last command did.</p>}
        </aside>
      </div>
    </div>
  );
}

export default function TerminalPage() {
  return <Suspense fallback={null}><Page /></Suspense>;
}
