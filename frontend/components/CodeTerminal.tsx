"use client";

import { useEffect, useRef, useState } from "react";
import { runCode, runTests, type RunResult, type TestOutcome } from "@/lib/runner";
import type { PracticeProblem } from "@/lib/types";

const key = (id: string, p: PracticeProblem) => `gt:code:${id}:${p.id}`;

/** One problem with an editor, a Run button (your own input) and a Submit button (every test). */
export default function CodeTerminal({ problem, scope }: { problem: PracticeProblem; scope: string }) {
  const [code, setCode] = useState(problem.starter);
  const [stdin, setStdin] = useState(problem.tests[0]?.input ?? "");
  const [run, setRun] = useState<RunResult | null>(null);
  const [results, setResults] = useState<TestOutcome[] | null>(null);
  const [busy, setBusy] = useState<"" | "run" | "submit">("");
  const [hint, setHint] = useState(false);
  const [sol, setSol] = useState(false);
  const area = useRef<HTMLTextAreaElement | null>(null);

  useEffect(() => {
    let saved: string | null = null;
    try { saved = localStorage.getItem(key(scope, problem)); } catch { /* private mode */ }
    setCode(saved ?? problem.starter);
    setStdin(problem.tests[0]?.input ?? "");
    setRun(null); setResults(null); setHint(false); setSol(false);
  }, [problem, scope]);

  const edit = (v: string) => {
    setCode(v);
    try { localStorage.setItem(key(scope, problem), v); } catch { /* ignore */ }
  };

  const onKey = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === "Tab") {
      e.preventDefault();
      const el = e.currentTarget, a = el.selectionStart, b = el.selectionEnd;
      edit(code.slice(0, a) + "    " + code.slice(b));
      requestAnimationFrame(() => { if (area.current) area.current.selectionStart = area.current.selectionEnd = a + 4; });
    } else if ((e.ctrlKey || e.metaKey) && e.key === "Enter") {
      e.preventDefault();
      void doRun();
    }
  };

  const doRun = async () => {
    setBusy("run"); setResults(null);
    setRun(await runCode(problem.language, code, stdin));
    setBusy("");
  };
  const submit = async () => {
    setBusy("submit"); setRun(null);
    setResults(await runTests(problem.language, code, problem.tests));
    setBusy("");
  };

  const passed = results ? results.filter((r) => r.ok).length : 0;
  const all = results && results.length === problem.tests.length && passed === problem.tests.length;

  return (
    <div className="term">
      <h3 className="term-title">{problem.title} <span className="term-lang">{problem.label}</span></h3>
      <p className="term-text">{problem.statement}</p>
      <textarea ref={area} className="term-code" spellCheck={false} aria-label={`${problem.label} code`} value={code}
        onChange={(e) => edit(e.target.value)} onKeyDown={onKey} rows={Math.min(16, Math.max(8, code.split("\n").length + 1))} />
      <label className="term-label" htmlFor={`in-${problem.id}`}>Input for Run</label>
      <textarea id={`in-${problem.id}`} className="term-in" spellCheck={false} value={stdin} onChange={(e) => setStdin(e.target.value)} rows={2} />
      <div className="term-bar">
        <button className="pill" onClick={doRun} disabled={!!busy}>{busy === "run" ? "Running" : "Run"}</button>
        <button className="pill on" onClick={submit} disabled={!!busy}>{busy === "submit" ? "Checking" : "Submit"}</button>
        {problem.hint && <button className="pill" onClick={() => setHint((v) => !v)}>Hint</button>}
        <button className="pill" onClick={() => edit(problem.starter)}>Reset</button>
      </div>
      {hint && <p className="sub small">{problem.hint}</p>}

      {run && (
        <pre className="term-out">{run.stdout}{run.stderr && <span className="term-err">{run.stderr}</span>}{!run.stdout && !run.stderr && "(no output)"}</pre>
      )}
      {results && (
        <div className="term-res">
          <p className={all ? "term-pass" : "term-fail"}>{all ? "All tests passed." : `${passed} of ${problem.tests.length} tests passed.`}</p>
          {results.map((r, i) => (
            <div key={i} className={`term-case ${r.ok ? "ok" : "bad"}`}>
              <b>{r.ok ? "Passed" : "Failed"}</b> test {i + 1}
              {!r.ok && (
                <pre>{"Input:    " + (r.input || "(none)") + "\nExpected: " + r.expected + "\nGot:      " + (r.actual || "(nothing)") + (r.error ? "\n" + r.error : "")}</pre>
              )}
            </div>
          ))}
        </div>
      )}
      <button className="term-link" onClick={() => setSol((v) => !v)}>{sol ? "Hide solution" : "Show solution"}</button>
      {sol && <pre className="term-out">{problem.solution || "No solution was written."}</pre>}
      <p className="sub small">Problems are written by AI and can contain mistakes. If a correct answer fails, check the expected output.</p>
    </div>
  );
}
