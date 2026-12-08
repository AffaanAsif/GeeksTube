// Runtimes for the video terminal. Nothing here loads until someone runs a line in that language,
// so the rest of the site stays fast. Python and JavaScript run in workers that can be stopped.

export type RtResult = { out: string; err: string };

const PY_WORKER = `
importScripts("https://cdn.jsdelivr.net/pyodide/v0.26.4/full/pyodide.js");
let py = null, out = "", err = "";
self.onmessage = async (e) => {
  const { id, code } = e.data;
  out = ""; err = "";
  try {
    if (!py) {
      py = await loadPyodide();
      py.setStdout({ batched: (s) => { out += s + "\\n"; } });
      py.setStderr({ batched: (s) => { err += s + "\\n"; } });
      py.setStdin({ stdin: () => undefined });
    }
    const r = await py.runPythonAsync(code);
    if (r !== undefined && r !== null) { const rep = py.globals.get("repr"); out += rep(r) + "\\n"; rep.destroy && rep.destroy(); }
    if (r && r.destroy) r.destroy();
  } catch (ex) { err += String((ex && ex.message) || ex).split("\\n").filter(Boolean).slice(-3).join("\\n") + "\\n"; }
  self.postMessage({ id, out, err });
};`;

const JS_WORKER = `
let out = "", err = "";
const show = (x) => { if (typeof x === "string") return x; if (typeof x === "function") return String(x); try { const j = JSON.stringify(x); if (j === undefined) return String(x); return j.length > 70 && typeof x === "object" ? JSON.stringify(x, null, 1) : j; } catch (e) { return String(x); } };
const fmt = (a) => a.map(show).join(" ");
console.log = (...a) => { out += fmt(a) + "\\n"; };
console.info = console.log;
console.error = (...a) => { err += fmt(a) + "\\n"; };
console.warn = console.error;
self.onmessage = async (e) => {
  const { id, code } = e.data;
  out = ""; err = "";
  try {
    let r = (0, eval)(code.replace(/^\\s*(let|const)\\s+/gm, "var "));
    if (r && typeof r.then === "function") r = await r;
    if (r !== undefined) out += (typeof r === "string" ? JSON.stringify(r) : show(r)) + "\\n";
  } catch (ex) { err += String((ex && ex.name ? ex.name + ": " + ex.message : ex)) + "\\n"; }
  self.postMessage({ id, out, err });
};`;

type Kind = "python" | "javascript";
const workers: Partial<Record<Kind, Worker>> = {};
const ready: Partial<Record<Kind, boolean>> = {};
let seq = 0;
const blob = (src: string) => URL.createObjectURL(new Blob([src], { type: "text/javascript" }));

export function runInWorker(kind: Kind, code: string, onSlow?: () => void): Promise<RtResult> {
  return new Promise((resolve) => {
    let w = workers[kind];
    if (!w) {
      try { w = new Worker(blob(kind === "python" ? PY_WORKER : JS_WORKER)); } catch { resolve({ out: "", err: "This browser cannot run code here." }); return; }
      workers[kind] = w; ready[kind] = false;
    }
    const worker = w, id = ++seq;
    const first = !ready[kind] && kind === "python";
    const slow = first ? setTimeout(() => onSlow?.(), 600) : undefined;
    const done = (r: RtResult) => { clearTimeout(timer); clearTimeout(slow); worker.removeEventListener("message", onMsg); resolve(r); };
    const timer = setTimeout(() => {
      worker.terminate(); delete workers[kind]; ready[kind] = false;
      done({ out: "", err: "Stopped: it ran too long (a loop that never ends?). Your variables were reset." });
    }, first ? 90000 : 6000);
    const onMsg = (e: MessageEvent) => { if (e.data?.id !== id) return; ready[kind] = true; done({ out: e.data.out ?? "", err: e.data.err ?? "" }); };
    worker.addEventListener("message", onMsg);
    worker.onerror = () => { delete workers[kind]; done({ out: "", err: "The runner could not start." }); };
    worker.postMessage({ id, code });
  });
}

export function resetRuntime(kind: Kind) { workers[kind]?.terminate(); delete workers[kind]; ready[kind] = false; }

// ---------- SQL: a real SQLite in the browser ----------
const SQL_BASE = "https://cdn.jsdelivr.net/npm/sql.js@1.10.3/dist/";
type SqlDb = { exec: (q: string) => { columns: string[]; values: unknown[][] }[] };
let dbP: Promise<SqlDb> | null = null;

function loadDb(): Promise<SqlDb> {
  if (dbP) return dbP;
  dbP = new Promise<SqlDb>((resolve, reject) => {
    const s = document.createElement("script");
    s.src = SQL_BASE + "sql-wasm.js";
    s.onload = () => {
      const init = (window as unknown as { initSqlJs: (c: { locateFile: (f: string) => string }) => Promise<{ Database: new () => SqlDb }> }).initSqlJs;
      init({ locateFile: (f) => SQL_BASE + f }).then((SQL) => {
        const db = new SQL.Database();
        db.exec("CREATE TABLE courses(id INTEGER PRIMARY KEY, title TEXT, hours INTEGER, level TEXT);" +
          "INSERT INTO courses VALUES (1,'Linux basics',6,'beginner'),(2,'Git and GitHub',4,'beginner'),(3,'SQL queries',8,'beginner'),(4,'Python data',12,'intermediate'),(5,'Docker',10,'intermediate');");
        resolve(db);
      }, reject);
    };
    s.onerror = () => { dbP = null; reject(new Error("could not download the SQL engine")); };
    document.head.appendChild(s);
  });
  dbP.catch(() => { dbP = null; });
  return dbP;
}

function table(columns: string[], rows: unknown[][]): string {
  const cells = rows.map((r) => r.map((v) => (v === null ? "NULL" : String(v))));
  const w = columns.map((c, i) => Math.max(c.length, ...cells.map((r) => r[i].length)));
  const line = (r: string[]) => r.map((v, i) => v.padEnd(w[i])).join(" | ");
  return [line(columns), w.map((n) => "-".repeat(n)).join("-+-"), ...cells.map(line)].join("\n") + `\n(${rows.length} row${rows.length === 1 ? "" : "s"})\n`;
}

export async function runSql(q: string, onSlow?: () => void): Promise<RtResult> {
  const slow = setTimeout(() => onSlow?.(), 600);
  try {
    const db = await loadDb();
    clearTimeout(slow);
    const t = q.trim();
    if (t === ".tables") return { out: (db.exec("SELECT name FROM sqlite_master WHERE type='table'")[0]?.values.map((r) => r[0]).join("  ") ?? "") + "\n", err: "" };
    if (t.startsWith(".schema")) return { out: (db.exec("SELECT sql FROM sqlite_master WHERE sql IS NOT NULL")[0]?.values.map((r) => r[0] + ";").join("\n") ?? "") + "\n", err: "" };
    if (t === ".help") return { out: "Type SQL ending with ;   .tables lists tables   .schema shows them\n", err: "" };
    const res = db.exec(t);
    if (!res.length) return { out: "OK\n", err: "" };
    return { out: res.map((r) => table(r.columns, r.values)).join("\n"), err: "" };
  } catch (e) {
    clearTimeout(slow);
    return { out: "", err: String((e as Error).message ?? e) };
  }
}
