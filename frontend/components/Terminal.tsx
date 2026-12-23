"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { complete, newSession, promptParts, run, type Session } from "@/lib/shell";
import { resetRuntime, runInWorker, runSql } from "@/lib/termrt";
import { explainCmd } from "@/lib/termtasks";
import type { Mode } from "@/lib/termtopic";

type Line = { k: "cmd" | "out" | "err" | "info"; t: string; path?: string; branch?: string; ps?: string };
type Saved = { s: Session; hist: string[] };

const KEY = (id: string, mode: Mode) => `gt:term:${id}:${mode === "git" ? "bash" : mode}`;
const WELCOME: Record<Mode, string> = {
  bash: "Practice shell. Nothing here can harm your computer. Try:  ls   mkdir lab   cd lab   help",
  git: "Practice Git. Try:  mkdir demo && cd demo   git init   echo hi > a.txt   git status   git add .   git commit -m \"first\"",
  python: "Python 3.12 in your browser. Try:  2 + 2    print(\"hi\")    [x * 2 for x in range(5)]",
  javascript: "JavaScript in your browser. Try:  2 + 2    console.log(\"hi\")    [1, 2, 3].map((x) => x * 2)",
  sql: "SQLite in your browser, with a courses table ready. Try:  SELECT * FROM courses WHERE hours > 5;   (.tables, .schema)",
};
const PS: Record<string, [string, string]> = { python: [">>> ", "... "], javascript: ["> ", ".. "], sql: ["sqlite> ", "   ...> "] };

function open(s: string) { return (s.match(/[({[]/g) ?? []).length - (s.match(/[)}\]]/g) ?? []).length; }

export default function Terminal({ id, mode, label, fontSize, status, onRun, hint }: { id: string; mode: Mode; label: string; fontSize: number; status?: string; onRun?: (s: Session, hist: string[]) => void; hint?: () => string }) {
  const sess = useRef<Session>(newSession());
  const [lines, setLines] = useState<Line[]>([{ k: "info", t: WELCOME[mode] }]);
  const [text, setText] = useState("");
  const [hist, setHist] = useState<string[]>([]);
  const hi = useRef(-1);
  const buf = useRef<string[]>([]);
  const [more, setMore] = useState(false);
  const [busy, setBusy] = useState(false);
  const [, tick] = useState(0);
  const box = useRef<HTMLDivElement>(null);
  const inp = useRef<HTMLInputElement>(null);
  const shellMode = mode === "bash" || mode === "git";

  useEffect(() => {
    try {
      const raw = localStorage.getItem(KEY(id, mode));
      if (raw) {
        const v = JSON.parse(raw) as Saved;
        if (v?.s?.fs && v.s.cwd) sess.current = v.s;
        if (Array.isArray(v?.hist)) setHist(v.hist.slice(-100));
      }
    } catch { /* private mode or bad data */ }
    tick((n) => n + 1);
    let h0: string[] = [];
    try { const v = JSON.parse(localStorage.getItem(KEY(id, mode)) ?? "null") as Saved | null; if (Array.isArray(v?.hist)) h0 = v.hist.slice(-100); } catch { /* ignore */ }
    onRun?.(sess.current, h0);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id, mode]);

  const save = useCallback((h: string[]) => {
    try { localStorage.setItem(KEY(id, mode), JSON.stringify({ s: shellMode ? sess.current : newSession(), hist: h.slice(-100) } satisfies Saved)); } catch { /* full or blocked */ }
  }, [id, mode, shellMode]);

  useEffect(() => { box.current?.scrollTo({ top: box.current.scrollHeight }); }, [lines, busy]);

  const prompt = () => {
    if (shellMode) return promptParts(sess.current);
    return { path: "", branch: "" };
  };
  const ps = () => (shellMode ? "" : PS[mode][more ? 1 : 0]);

  async function exec(src: string) {
    const p = prompt();
    const shown: Line = { k: "cmd", t: src, path: p.path, branch: p.branch, ps: shellMode ? "" : PS[mode][buf.current.length ? 1 : 0] };
    const push = (...l: Line[]) => setLines((x) => [...x, ...l].slice(-400));
    if (shellMode) {
      const t = src.trim();
      push(shown);
      if (!t) return;
      if (t === "hint") { push({ k: "info", t: hint?.() ?? "No hint here. Try a command and see what happens." }); return; }
      if (t === "explain") {
        const last = [...hist].reverse().find((h) => h !== "explain" && h !== "hint");
        push({ k: "info", t: (last && explainCmd(last)) || "Run a command first, then type explain." });
        return;
      }
      if (t === "history") { push({ k: "out", t: hist.map((h, i) => `${String(i + 1).padStart(4)}  ${h}`).join("\n") }); return; }
      const r = run(sess.current, src);
      if (r.clear) setLines([]);
      const add: Line[] = [];
      if (r.out) add.push({ k: "out", t: r.out.replace(/\n$/, "") });
      if (r.err) add.push({ k: "err", t: r.err });
      if (add.length) push(...add);
      tick((n) => n + 1);
      return;
    }
    // Python, JavaScript and SQL: collect a whole block, then run it
    push(shown);
    const part = buf.current;
    const trimmed = src.trimEnd();
    if (mode === "sql") {
      part.push(src);
      const all = part.join(" ").trim();
      if (!all.startsWith(".") && !all.endsWith(";")) { setMore(true); return; }
      buf.current = []; setMore(false);
      if (!all) return;
      setBusy(true);
      const r = await runSql(all, () => push({ k: "info", t: "Loading the SQL engine (first time only)…" }));
      setBusy(false);
      if (r.out) push({ k: "out", t: r.out.replace(/\n$/, "") });
      if (r.err) push({ k: "err", t: r.err });
      return;
    }
    if (part.length === 0) {
      if (!trimmed) return;
      const needs = mode === "python" ? trimmed.endsWith(":") || open(trimmed) > 0 || trimmed.endsWith("\\") : open(trimmed) > 0;
      part.push(src);
      if (needs) { setMore(true); return; }
    } else {
      const blank = !trimmed;
      part.push(src);
      const unbalanced = open(part.join("\n")) > 0;
      if (mode === "python" ? !blank : unbalanced) { setMore(true); return; }
    }
    const code = part.join("\n");
    buf.current = []; setMore(false);
    setBusy(true);
    const r = await runInWorker(mode, code, () => push({ k: "info", t: "Loading Python (first time only, about 10 MB)…" }));
    setBusy(false);
    if (r.out) push({ k: "out", t: r.out.replace(/\n$/, "") });
    if (r.err) push({ k: "err", t: r.err.replace(/\n$/, "") });
  }

  const submit = async () => {
    const src = text;
    setText(""); hi.current = -1;
    const nh = src.trim() && hist[hist.length - 1] !== src.trim() ? [...hist, src.trim()] : hist;
    if (nh !== hist) setHist(nh);
    await exec(src);
    save(nh);
    onRun?.(sess.current, nh);
    inp.current?.focus();
  };

  const onKey = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "Enter") { e.preventDefault(); if (!busy) void submit(); return; }
    if (e.key === "ArrowUp") { e.preventDefault(); if (hist.length) { hi.current = hi.current < 0 ? hist.length - 1 : Math.max(0, hi.current - 1); setText(hist[hi.current]); } return; }
    if (e.key === "ArrowDown") { e.preventDefault(); if (hi.current >= 0) { hi.current += 1; if (hi.current >= hist.length) { hi.current = -1; setText(""); } else setText(hist[hi.current]); } return; }
    if (e.ctrlKey && e.key.toLowerCase() === "l") { e.preventDefault(); setLines([]); return; }
    if (e.ctrlKey && e.key.toLowerCase() === "c") {
      e.preventDefault();
      if (busy && !shellMode) { resetRuntime(mode as "python" | "javascript"); setBusy(false); setLines((x) => [...x, { k: "err", t: "^C stopped" }]); return; }
      buf.current = []; setMore(false); setLines((x) => [...x, { k: "cmd", t: text + "^C", ...prompt(), ps: shellMode ? "" : PS[mode][0] }]); setText(""); return;
    }
    if (e.key === "Tab" && shellMode) {
      e.preventDefault();
      const c = complete(sess.current, text);
      if (c.options.length === 1) setText(text.slice(0, text.length - c.prefix.length) + c.options[0] + (c.options[0].endsWith("/") ? "" : " "));
      else if (c.options.length > 1) {
        let pre = c.options[0];
        for (const o of c.options) while (!o.startsWith(pre)) pre = pre.slice(0, -1);
        if (pre.length > c.prefix.length) setText(text.slice(0, text.length - c.prefix.length) + pre);
        else setLines((x) => [...x, { k: "out", t: c.options.join("  ") }]);
      }
    }
  };

  const p = prompt();
  const pr = (l: { path?: string; branch?: string; ps?: string }) =>
    l.ps ? <span className="tm-dim">{l.ps}</span> : (
      <>
        <span className="tm-g">learner</span> <span className="tm-b">{l.path}</span>{l.branch ? <> <span className="tm-p">({l.branch})</span></> : null} <span className="tm-dim">$</span>{" "}
      </>
    );

  const statusLeft = status ?? (shellMode ? `${p.path}${p.branch ? ` (${p.branch})` : ""}` : label);

  return (
    <div className="tm" style={{ ["--tm-fs" as string]: `${fontSize}px` }}>
      <div className="tm-body" ref={box} role="log" aria-live="polite" onClick={() => { if (!window.getSelection()?.toString()) inp.current?.focus(); }}>
        {lines.map((l, i) => (
          <div key={i} className={`tm-line tm-${l.k}`}>{l.k === "cmd" ? <><span className="tm-ps">{pr(l)}</span>{l.t}</> : l.t}</div>
        ))}
        <div className="tm-line tm-row">
          {busy ? <span className="tm-dim">running…</span> : <>
            <span className="tm-ps">{shellMode ? pr({ path: p.path, branch: p.branch }) : <span className="tm-dim">{ps()}</span>}</span>
            <input
              ref={inp} className="tm-in" value={text} onChange={(e) => setText(e.target.value)} onKeyDown={onKey}
              autoCapitalize="off" autoCorrect="off" autoComplete="off" spellCheck={false} aria-label="Terminal input"
              enterKeyHint="go"
            />
          </>}
        </div>
      </div>
      <div className="tm-status"><span>{statusLeft}</span><span>{shellMode ? "Tab completes · Ctrl+L clears" : mode === "sql" ? "End a query with ;" : "Enter runs · Ctrl+C stops"}</span></div>
    </div>
  );
}
