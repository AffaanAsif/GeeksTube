// Runs learner code. Python and JavaScript run inside the browser (a worker that can be stopped);
// every other language goes to the backend, which forwards it to a code runner.

export type RunResult = { stdout: string; stderr: string; timedOut?: boolean; unavailable?: boolean };
export type TestCase = { input: string; expected: string };

const BASE = (process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000").replace(/\/$/, "");

const JS_WORKER = `
self.onmessage = async (e) => {
  const { id, code, stdin } = e.data;
  let out = "", err = "";
  const lines = stdin.split("\\n"); let i = 0;
  const fmt = (a) => a.map((x) => (typeof x === "string" ? x : (() => { try { return JSON.stringify(x); } catch { return String(x); } })())).join(" ");
  const con = { log: (...a) => { out += fmt(a) + "\\n"; }, info: (...a) => { out += fmt(a) + "\\n"; }, error: (...a) => { err += fmt(a) + "\\n"; }, warn: (...a) => { err += fmt(a) + "\\n"; } };
  const readline = () => (i < lines.length ? lines[i++] : null);
  const require = (m) => ({ readFileSync: () => stdin, createInterface: () => ({ on: () => {} }) });
  try {
    const AsyncFunction = Object.getPrototypeOf(async function () {}).constructor;
    await new AsyncFunction("console", "readline", "prompt", "require", "input", code)(con, readline, readline, require, readline);
  } catch (ex) { err += String((ex && ex.stack) || ex).split("\\n").slice(0, 3).join("\\n") + "\\n"; }
  self.postMessage({ id, stdout: out, stderr: err });
};`;

const PY_WORKER = `
importScripts("https://cdn.jsdelivr.net/pyodide/v0.26.4/full/pyodide.js");
let py = null;
self.onmessage = async (e) => {
  const { id, code, stdin } = e.data;
  let out = "", err = "";
  try {
    if (!py) py = await loadPyodide();
    const lines = stdin.split("\\n"); let i = 0;
    py.setStdin({ stdin: () => (i < lines.length ? lines[i++] : undefined) });
    py.setStdout({ batched: (s) => { out += s + "\\n"; } });
    py.setStderr({ batched: (s) => { err += s + "\\n"; } });
    await py.runPythonAsync(code);
  } catch (ex) { err += String((ex && ex.message) || ex).split("\\n").slice(-4).join("\\n") + "\\n"; }
  self.postMessage({ id, stdout: out, stderr: err });
};`;

let seq = 0;
let pyWorker: Worker | null = null;
let pyReady = false;
const url = (src: string) => URL.createObjectURL(new Blob([src], { type: "text/javascript" }));

function inBrowser(kind: "python" | "javascript", code: string, stdin: string): Promise<RunResult> {
  return new Promise((resolve) => {
    let w: Worker;
    try {
      if (kind === "python") { if (!pyWorker) { pyWorker = new Worker(url(PY_WORKER)); pyReady = false; } w = pyWorker; }
      else w = new Worker(url(JS_WORKER));
    } catch {
      resolve({ stdout: "", stderr: "This browser cannot run code here.", unavailable: true });
      return;
    }
    const id = ++seq;
    const limit = kind === "python" && !pyReady ? 90000 : 8000; // the first Python run downloads the interpreter
    const done = (r: RunResult) => { clearTimeout(timer); w.removeEventListener("message", onMsg); if (kind === "javascript") w.terminate(); resolve(r); };
    const timer = setTimeout(() => {
      w.terminate();
      if (kind === "python") pyWorker = null;
      done({ stdout: "", stderr: "Stopped after a few seconds. Check for an infinite loop.", timedOut: true });
    }, limit);
    const onMsg = (e: MessageEvent) => {
      if (e.data?.id !== id) return;
      if (kind === "python") pyReady = true;
      done({ stdout: e.data.stdout ?? "", stderr: e.data.stderr ?? "" });
    };
    w.addEventListener("message", onMsg);
    w.onerror = () => done({ stdout: "", stderr: "The code runner failed to start." });
    w.postMessage({ id, code, stdin });
  });
}

async function remote(language: string, code: string, stdin: string): Promise<RunResult> {
  try {
    const res = await fetch(`${BASE}/api/run`, {
      method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ language, code, stdin }),
    });
    if (!res.ok) {
      let msg = `Could not run the code (${res.status}).`;
      try { msg = (await res.json()).detail || msg; } catch { /* keep default */ }
      return { stdout: "", stderr: msg, unavailable: res.status === 503 };
    }
    const d = await res.json();
    return { stdout: d.stdout ?? "", stderr: d.stderr ?? "" };
  } catch {
    return { stdout: "", stderr: "Could not reach the code runner.", unavailable: true };
  }
}

export function runCode(language: string, code: string, stdin: string): Promise<RunResult> {
  if (language === "python" || language === "javascript") return inBrowser(language, code, stdin);
  return remote(language, code, stdin);
}

const lines = (t: string) => t.replace(/\r\n/g, "\n").trimEnd().split("\n").map((l) => l.trimEnd());
export const sameOutput = (a: string, b: string) => JSON.stringify(lines(a)) === JSON.stringify(lines(b));

export type TestOutcome = { ok: boolean; input: string; expected: string; actual: string; error: string };

export async function runTests(language: string, code: string, tests: TestCase[]): Promise<TestOutcome[]> {
  const out: TestOutcome[] = [];
  for (const t of tests) {
    const r = await runCode(language, code, t.input);
    out.push({ ok: !r.stderr.trim() && sameOutput(r.stdout, t.expected), input: t.input, expected: t.expected, actual: r.stdout, error: r.stderr });
    if (r.unavailable || r.timedOut) break; // no point running the rest
  }
  return out;
}
