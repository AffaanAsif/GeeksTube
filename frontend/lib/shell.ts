// A small practice shell for the terminal under a video. Everything lives in memory (a virtual file system),
// so it is instant, free and safe. It covers the commands beginners meet in Linux and Git videos.

export type FS = Record<string, string | null>; // absolute path -> file text, or null for a folder
export type Commit = { id: string; msg: string; parent: string | null; files: Record<string, string> };
export type Git = {
  root: string; branch: string; heads: Record<string, string | null>; commits: Record<string, Commit>;
  index: Record<string, string>; user: { name: string; email: string }; remotes: Record<string, string>;
};
export type Session = { cwd: string; fs: FS; modes: Record<string, string>; git: Git | null };
export type Out = { out: string; err: string; clear?: boolean };

export const HOME = "/home/learner";

export function newSession(): Session {
  return {
    cwd: HOME,
    fs: {
      "/home": null, [HOME]: null,
      [`${HOME}/notes.txt`]: "linux is fun\nbash is a shell\nthe shell runs commands\n",
      [`${HOME}/todo.txt`]: "learn ls\nlearn cd\nlearn grep\n",
      [`${HOME}/projects`]: null,
    },
    modes: {}, git: null,
  };
}

// ---------- paths ----------
export function resolve(cwd: string, p: string): string {
  if (p === "~" || p.startsWith("~/")) p = HOME + p.slice(1);
  const parts = (p.startsWith("/") ? p : `${cwd}/${p}`).split("/");
  const st: string[] = [];
  for (const s of parts) {
    if (!s || s === ".") continue;
    if (s === "..") st.pop(); else st.push(s);
  }
  return "/" + st.join("/");
}
const base = (p: string) => p.slice(p.lastIndexOf("/") + 1);
const parent = (p: string) => p.slice(0, p.lastIndexOf("/")) || "/";
const isDir = (s: Session, p: string) => p === "/" || s.fs[p] === null;
const exists = (s: Session, p: string) => p === "/" || p in s.fs;
const kids = (s: Session, dir: string) =>
  Object.keys(s.fs).filter((k) => parent(k) === dir && k !== dir).sort((a, b) => base(a).localeCompare(base(b)));
const under = (s: Session, dir: string) => Object.keys(s.fs).filter((k) => k.startsWith(dir === "/" ? "/" : dir + "/"));
export const shortPath = (cwd: string) => (cwd === HOME ? "~" : cwd.startsWith(HOME + "/") ? "~" + cwd.slice(HOME.length) : cwd);

function glob(p: string): RegExp {
  return new RegExp("^" + p.replace(/[.+^${}()|[\]\\]/g, "\\$&").replace(/\*/g, ".*").replace(/\?/g, ".") + "$");
}

// ---------- parsing ----------
function splitTop(line: string, sep: string): string[] {
  const out: string[] = [];
  let cur = "", q = "";
  for (let i = 0; i < line.length; i++) {
    const c = line[i];
    if (q) { cur += c; if (c === q) q = ""; continue; }
    if (c === '"' || c === "'") { q = c; cur += c; continue; }
    if (line.startsWith(sep, i)) { out.push(cur); cur = ""; i += sep.length - 1; continue; }
    cur += c;
  }
  out.push(cur);
  return out;
}
function words(seg: string): string[] {
  const out: string[] = [];
  let cur = "", q = "", has = false;
  for (let i = 0; i < seg.length; i++) {
    const c = seg[i];
    if (q) { if (c === q) q = ""; else cur += c; continue; }
    if (c === '"' || c === "'") { q = c; has = true; continue; }
    if (/\s/.test(c)) { if (cur || has) out.push(cur); cur = ""; has = false; continue; }
    if (c === ">" ) { if (cur || has) out.push(cur); cur = ""; has = false; if (seg[i + 1] === ">") { out.push(">>"); i++; } else out.push(">"); continue; }
    cur += c;
  }
  if (cur || has) out.push(cur);
  return out;
}

const OK: Out = { out: "", err: "" };
const fail = (m: string): Out => ({ out: "", err: m });
const text = (out: string): Out => ({ out, err: "" });

// ---------- permissions ----------
function rwx(mode: string, dir: boolean): string {
  const bits = mode.padStart(3, "0").split("").map((d) => parseInt(d, 8));
  return (dir ? "d" : "-") + bits.map((b) => (b & 4 ? "r" : "-") + (b & 2 ? "w" : "-") + (b & 1 ? "x" : "-")).join("");
}
function chmod(s: Session, spec: string, path: string): string {
  const cur = (s.modes[path] ?? (isDir(s, path) ? "755" : "644")).padStart(3, "0").split("").map(Number);
  if (/^[0-7]{3}$/.test(spec)) { s.modes[path] = spec; return ""; }
  const m = /^([ugoa]*)([+\-=])([rwx]+)$/.exec(spec);
  if (!m) return `chmod: invalid mode: '${spec}'`;
  const who = m[1] || "a";
  const v = (m[3].includes("r") ? 4 : 0) | (m[3].includes("w") ? 2 : 0) | (m[3].includes("x") ? 1 : 0);
  ["u", "g", "o"].forEach((w, i) => {
    if (!(who.includes("a") || who.includes(w))) return;
    cur[i] = m[2] === "+" ? cur[i] | v : m[2] === "-" ? cur[i] & ~v : v;
  });
  s.modes[path] = cur.join("");
  return "";
}

// ---------- filters used after a pipe ----------
function filter(cmd: string, args: string[], input: string): Out {
  const lines = input.split("\n");
  if (lines[lines.length - 1] === "") lines.pop();
  const flags = args.filter((a) => a.startsWith("-") && a.length > 1);
  const rest = args.filter((a) => !a.startsWith("-") || a.length === 1);
  if (cmd === "grep") {
    const pat = rest[0] ?? "";
    let re: RegExp;
    try { re = new RegExp(pat, flags.some((f) => f.includes("i")) ? "i" : ""); } catch { re = new RegExp(pat.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")); }
    const inv = flags.some((f) => f.includes("v")), num = flags.some((f) => f.includes("n"));
    const hit = lines.map((l, i) => ({ l, i })).filter((x) => re.test(x.l) !== inv);
    if (flags.some((f) => f.includes("c"))) return text(String(hit.length) + "\n");
    return text(hit.map((x) => (num ? `${x.i + 1}:` : "") + x.l).join("\n") + (hit.length ? "\n" : ""));
  }
  if (cmd === "wc") {
    const w = lines.join(" ").split(/\s+/).filter(Boolean).length, c = input.length;
    if (flags.includes("-l")) return text(`${lines.length}\n`);
    if (flags.includes("-w")) return text(`${w}\n`);
    if (flags.includes("-c")) return text(`${c}\n`);
    return text(`${lines.length} ${w} ${c}\n`);
  }
  if (cmd === "head" || cmd === "tail") {
    const ni = args.indexOf("-n"), short = args.find((x) => /^-\d+$/.test(x));
    const n = ni >= 0 ? parseInt(args[ni + 1], 10) || 10 : short ? Math.abs(parseInt(short, 10)) : 10;
    const part = cmd === "head" ? lines.slice(0, n) : lines.slice(-n);
    return text(part.join("\n") + (part.length ? "\n" : ""));
  }
  if (cmd === "sort") { const r = [...lines].sort(); if (flags.includes("-r")) r.reverse(); return text(r.join("\n") + (r.length ? "\n" : "")); }
  if (cmd === "uniq") return text(lines.filter((l, i) => i === 0 || l !== lines[i - 1]).join("\n") + (lines.length ? "\n" : ""));
  return text(input);
}
const FILTERS = new Set(["grep", "wc", "head", "tail", "sort", "uniq", "cat"]);

// ---------- Git ----------
function hash(str: string): string {
  let h1 = 5381, h2 = 52711, out = "";
  for (let r = 0; r < 5; r++) {
    for (let i = 0; i < str.length; i++) { const c = str.charCodeAt(i); h1 = ((h1 << 5) + h1 + c) | 0; h2 = ((h2 << 5) ^ h2 ^ c) | 0; }
    out += (h1 >>> 0).toString(16).padStart(8, "0") + (h2 >>> 0).toString(16).padStart(8, "0");
    str += out;
  }
  return out.slice(0, 40);
}
const rel = (g: Git, p: string) => p.slice(g.root.length + 1);
function workFiles(s: Session, g: Git): Record<string, string> {
  const o: Record<string, string> = {};
  for (const k of under(s, g.root)) { const v = s.fs[k]; if (v !== null && !k.startsWith(g.root + "/.git/")) o[rel(g, k)] = v; }
  return o;
}
const headFiles = (g: Git) => (g.heads[g.branch] ? g.commits[g.heads[g.branch]!].files : {});
function sameMap(a: Record<string, string>, b: Record<string, string>) {
  const ka = Object.keys(a), kb = Object.keys(b);
  return ka.length === kb.length && ka.every((k) => a[k] === b[k]);
}
function lineDiff(path: string, a: string, b: string): string {
  const al = a.split("\n"), bl = b.split("\n");
  const out = [`diff --git a/${path} b/${path}`, `--- a/${path}`, `+++ b/${path}`];
  al.forEach((l) => { if (!bl.includes(l) && l !== "") out.push("-" + l); });
  bl.forEach((l) => { if (!al.includes(l) && l !== "") out.push("+" + l); });
  return out.join("\n") + "\n";
}

function git(s: Session, args: string[]): Out {
  const sub = args[0];
  if (!sub || sub === "help" || sub === "--help") {
    return text("usage: git <command>\n\ncommon commands in this practice terminal:\n  init, status, add, commit, log, diff, branch, checkout, switch, config, remote, push\n");
  }
  if (sub === "--version") return text("git version 2.43.0\n");
  if (sub === "config") {
    const a = args.filter((x) => x !== "--global" && x !== "--local");
    if (!s.git) { s.git = null; }
    const key = a[1];
    if (a.length >= 3 && s.git) { if (key === "user.name") s.git.user.name = a[2]; if (key === "user.email") s.git.user.email = a[2]; }
    if (a.length === 2 && s.git) return text((key === "user.name" ? s.git.user.name : key === "user.email" ? s.git.user.email : "") + "\n");
    return OK;
  }
  if (sub === "clone") return fail("This practice terminal cannot download from the internet. In a real terminal, clone works as shown in the video.");
  if (sub === "init") {
    if (s.git && s.git.root === s.cwd) return text(`Reinitialized existing Git repository in ${s.cwd}/.git/\n`);
    s.git = { root: s.cwd, branch: "main", heads: { main: null }, commits: {}, index: {}, user: { name: "Learner", email: "learner@geekstube.tech" }, remotes: {} };
    s.fs[`${s.cwd}/.git`] = null;
    return text(`Initialized empty Git repository in ${s.cwd}/.git/\n`);
  }
  const g = s.git;
  if (!g || !(s.cwd === g.root || s.cwd.startsWith(g.root + "/"))) return fail("fatal: not a git repository (or any of the parent directories): .git");
  const head = headFiles(g);
  const work = workFiles(s, g);

  if (sub === "status") {
    let o = `On branch ${g.branch}\n`;
    if (!g.heads[g.branch]) o += "\nNo commits yet\n";
    const staged: string[] = [], unstaged: string[] = [], untracked: string[] = [];
    for (const k of Object.keys(g.index)) if (!(k in head)) staged.push(`\tnew file:   ${k}`); else if (head[k] !== g.index[k]) staged.push(`\tmodified:   ${k}`);
    for (const k of Object.keys(head)) if (!(k in g.index)) staged.push(`\tdeleted:    ${k}`);
    for (const k of Object.keys(g.index)) { if (!(k in work)) unstaged.push(`\tdeleted:    ${k}`); else if (work[k] !== g.index[k]) unstaged.push(`\tmodified:   ${k}`); }
    for (const k of Object.keys(work)) if (!(k in g.index) && !(k in head)) untracked.push(`\t${k}`);
    if (staged.length) o += `\nChanges to be committed:\n  (use "git restore --staged <file>..." to unstage)\n${staged.join("\n")}\n`;
    if (unstaged.length) o += `\nChanges not staged for commit:\n  (use "git add <file>..." to update what will be committed)\n${unstaged.join("\n")}\n`;
    if (untracked.length) o += `\nUntracked files:\n  (use "git add <file>..." to include in what will be committed)\n${untracked.join("\n")}\n`;
    if (!staged.length && !unstaged.length && !untracked.length) o += "\nnothing to commit, working tree clean\n";
    else if (!staged.length && !unstaged.length) o += '\nnothing added to commit but untracked files present (use "git add" to track)\n';
    else if (!staged.length) o += '\nno changes added to commit (use "git add" and/or "git commit -a")\n';
    return text(o);
  }
  if (sub === "add") {
    const targets = args.slice(1).filter((a) => !a.startsWith("-") || a === "-A" || a === ".");
    if (!targets.length) return fail("Nothing specified, nothing added.");
    const all = args.includes("-A") || args.includes(".") || args.includes("--all");
    if (all) {
      for (const k of Object.keys(work)) g.index[k] = work[k];
      for (const k of Object.keys(g.index)) if (!(k in work)) delete g.index[k];
      return OK;
    }
    for (const t of targets) {
      const p = resolve(s.cwd, t), r = rel(g, p);
      if (isDir(s, p) && p !== "/") { for (const k of Object.keys(work)) if (k.startsWith(r + "/")) g.index[k] = work[k]; continue; }
      if (r in work) g.index[r] = work[r];
      else if (r in g.index || r in head) delete g.index[r];
      else return fail(`fatal: pathspec '${t}' did not match any files`);
    }
    return OK;
  }
  if (sub === "commit") {
    const mi = args.findIndex((a) => a === "-m" || a === "-am" || a === "-ma");
    if (args.includes("-am")) for (const k of Object.keys(g.index)) { if (k in work) g.index[k] = work[k]; else delete g.index[k]; }
    if (mi < 0 || !args[mi + 1]) return fail('Aborting commit: write a message with git commit -m "your message"');
    if (sameMap(g.index, head)) return text("nothing to commit, working tree clean\n");
    const msg = args[mi + 1], prev = g.heads[g.branch];
    const id = hash(msg + (prev ?? "") + Object.keys(g.commits).length);
    const before = headFiles(g);
    const changed = new Set([...Object.keys(g.index), ...Object.keys(before)].filter((k) => g.index[k] !== before[k])).size;
    g.commits[id] = { id, msg, parent: prev, files: { ...g.index } };
    g.heads[g.branch] = id;
    return text(`[${g.branch}${prev ? "" : " (root-commit)"} ${id.slice(0, 7)}] ${msg}\n ${changed} file${changed === 1 ? "" : "s"} changed\n`);
  }
  if (sub === "log") {
    const one = args.includes("--oneline");
    let id = g.heads[g.branch];
    if (!id) return fail(`fatal: your current branch '${g.branch}' does not have any commits yet`);
    const o: string[] = [];
    while (id) {
      const c: Commit = g.commits[id];
      if (one) o.push(`${id.slice(0, 7)} ${c.msg}`);
      else o.push(`commit ${id}\nAuthor: ${g.user.name} <${g.user.email}>\n\n    ${c.msg}\n`);
      id = c.parent;
    }
    return text(o.join("\n") + "\n");
  }
  if (sub === "diff") {
    const d: string[] = [];
    for (const k of Object.keys(g.index)) if (k in work && work[k] !== g.index[k]) d.push(lineDiff(k, g.index[k], work[k]));
    return text(d.join(""));
  }
  if (sub === "branch") {
    const a = args.slice(1).filter((x) => !x.startsWith("-"));
    if (args.includes("-d") || args.includes("-D")) {
      const n = a[0];
      if (!n || !(n in g.heads)) return fail(`error: branch '${n}' not found.`);
      if (n === g.branch) return fail(`error: cannot delete branch '${n}' used by worktree`);
      delete g.heads[n];
      return text(`Deleted branch ${n}.\n`);
    }
    if (!a.length) return text(Object.keys(g.heads).sort().map((b) => (b === g.branch ? "* " : "  ") + b).join("\n") + "\n");
    if (a[0] in g.heads) return fail(`fatal: a branch named '${a[0]}' already exists`);
    g.heads[a[0]] = g.heads[g.branch];
    return OK;
  }
  if (sub === "checkout" || sub === "switch") {
    const create = args.includes("-b") || args.includes("-c") || args.includes("-B");
    const name = args.slice(1).filter((x) => !x.startsWith("-"))[0];
    if (!name) return fail("error: missing branch name");
    if (create) {
      if (name in g.heads) return fail(`fatal: a branch named '${name}' already exists`);
      g.heads[name] = g.heads[g.branch]; g.branch = name;
      return text(`Switched to a new branch '${name}'\n`);
    }
    if (!(name in g.heads)) return fail(`error: pathspec '${name}' did not match any file(s) known to git`);
    if (name === g.branch) return text(`Already on '${name}'\n`);
    const target = g.heads[name] ? g.commits[g.heads[name]!].files : {};
    const keys = new Set([...Object.keys(head), ...Object.keys(target)]);
    for (const k of keys) {
      if (head[k] === target[k]) continue;
      if (work[k] !== g.index[k] || g.index[k] !== head[k]) return fail(`error: Your local changes to '${k}' would be overwritten by checkout. Commit or discard them first.`);
    }
    for (const k of keys) {
      if (head[k] === target[k]) continue;
      const p = `${g.root}/${k}`;
      if (k in target) {
        let d = parent(p);
        while (d.length > g.root.length) { s.fs[d] = null; d = parent(d); }
        s.fs[p] = target[k]; g.index[k] = target[k];
      } else { delete s.fs[p]; delete g.index[k]; }
    }
    g.branch = name;
    return text(`Switched to branch '${name}'\n`);
  }
  if (sub === "remote") {
    if (args[1] === "add" && args[2] && args[3]) { g.remotes[args[2]] = args[3]; return OK; }
    return text(Object.entries(g.remotes).map(([n, u]) => `${n}\t${u} (fetch)\n${n}\t${u} (push)`).join("\n") + (Object.keys(g.remotes).length ? "\n" : ""));
  }
  if (sub === "push" || sub === "pull" || sub === "fetch") {
    return text("Practice terminal: there is no real GitHub here, so nothing was sent.\nIn a real terminal this would " + (sub === "push" ? "upload your commits to the remote." : "download changes from the remote.") + "\n");
  }
  return fail(`git: '${sub}' is not available in this practice terminal. Try: status, add, commit, log, diff, branch, checkout.`);
}

// ---------- the commands ----------
const HELP = `Commands you can try here:
  ls  cd  pwd  mkdir  touch  cat  echo  rm  mv  cp  find  grep  wc  head  tail  sort
  chmod  whoami  date  clear  history  git  (and pipes like  cat notes.txt | grep linux)
Tip: Tab completes names, the up arrow repeats a command.
`;

function one(s: Session, argv: string[], input: string | null): Out {
  const [cmd, ...a] = argv;
  if (input !== null && FILTERS.has(cmd) && !(cmd === "cat" && a.some((x) => !x.startsWith("-")))) return filter(cmd, a, input);
  const flags = a.filter((x) => x.startsWith("-") && x.length > 1 && !/^-\d/.test(x)).join("");
  const args = a.filter((x) => !(x.startsWith("-") && x.length > 1 && !/^-\d/.test(x)));
  const P = (x: string) => resolve(s.cwd, x);
  switch (cmd) {
    case "pwd": return text(s.cwd + "\n");
    case "whoami": return text("learner\n");
    case "date": return text(new Date().toString() + "\n");
    case "clear": return { out: "", err: "", clear: true };
    case "help": return text(HELP);
    case "echo": return text(a.join(" ") + "\n");
    case "cd": {
      const p = args[0] ? P(args[0]) : HOME;
      if (!exists(s, p)) return fail(`bash: cd: ${args[0]}: No such file or directory`);
      if (!isDir(s, p)) return fail(`bash: cd: ${args[0]}: Not a directory`);
      s.cwd = p; return OK;
    }
    case "ls": {
      const p = P(args[0] ?? ".");
      if (!exists(s, p)) return fail(`ls: cannot access '${args[0]}': No such file or directory`);
      if (!isDir(s, p)) return text(base(p) + "\n");
      let list = kids(s, p);
      if (!flags.includes("a")) list = list.filter((k) => !base(k).startsWith("."));
      if (flags.includes("l")) {
        const rows = list.map((k) => {
          const d = isDir(s, k), size = d ? 4096 : (s.fs[k] ?? "").length;
          return `${rwx(s.modes[k] ?? (d ? "755" : "644"), d)} 1 learner learner ${String(size).padStart(5)} ${base(k)}${d ? "/" : ""}`;
        });
        return text(`total ${rows.length}\n` + rows.join("\n") + (rows.length ? "\n" : ""));
      }
      return text(list.map((k) => base(k) + (isDir(s, k) ? "/" : "")).join("  ") + (list.length ? "\n" : ""));
    }
    case "mkdir": {
      if (!args.length) return fail("mkdir: missing operand");
      for (const t of args) {
        const p = P(t);
        if (exists(s, p)) { if (flags.includes("p")) continue; return fail(`mkdir: cannot create directory '${t}': File exists`); }
        if (!exists(s, parent(p))) {
          if (!flags.includes("p")) return fail(`mkdir: cannot create directory '${t}': No such file or directory`);
          let d = parent(p); const need: string[] = [];
          while (!exists(s, d)) { need.push(d); d = parent(d); }
          need.reverse().forEach((x) => { s.fs[x] = null; });
        }
        s.fs[p] = null;
      }
      return OK;
    }
    case "touch": {
      for (const t of args) { const p = P(t); if (!exists(s, parent(p))) return fail(`touch: cannot touch '${t}': No such file or directory`); if (!(p in s.fs)) s.fs[p] = ""; }
      return args.length ? OK : fail("touch: missing file operand");
    }
    case "cat": {
      if (!args.length) return fail("cat: missing file operand");
      let o = "";
      for (const t of args) {
        const p = P(t);
        if (!exists(s, p)) return { out: o, err: `cat: ${t}: No such file or directory` };
        if (isDir(s, p)) return { out: o, err: `cat: ${t}: Is a directory` };
        o += s.fs[p];
      }
      return text(o);
    }
    case "head": case "tail": case "grep": case "wc": case "sort": case "uniq": {
      const nIdx = a.indexOf("-n");
      const ops = a.map((x, i) => ({ x, i })).filter((o) => !o.x.startsWith("-") && o.i !== nIdx + 1 + (nIdx < 0 ? 999 : 0));
      const f = cmd === "grep" ? (ops.length >= 2 ? ops[1] : undefined) : ops[ops.length - 1];
      if (!f) return fail(`${cmd}: missing file operand`);
      const p = P(f.x);
      if (!exists(s, p) || isDir(s, p)) return fail(`${cmd}: ${f.x}: No such file or directory`);
      return filter(cmd, a.filter((_, i) => i !== f.i), s.fs[p] ?? "");
    }
    case "rm": case "rmdir": {
      if (!args.length) return fail(`${cmd}: missing operand`);
      for (const t of args) {
        const p = P(t);
        if (!exists(s, p)) { if (flags.includes("f")) continue; return fail(`${cmd}: cannot remove '${t}': No such file or directory`); }
        if (isDir(s, p) && cmd === "rm" && !/r|R/.test(flags)) return fail(`rm: cannot remove '${t}': Is a directory (use rm -r)`);
        if (isDir(s, p) && cmd === "rmdir" && kids(s, p).length) return fail(`rmdir: failed to remove '${t}': Directory not empty`);
        if (p === HOME || p === "/home") return fail(`${cmd}: refusing to remove '${t}'`);
        for (const k of under(s, p)) { delete s.fs[k]; delete s.modes[k]; }
        delete s.fs[p]; delete s.modes[p];
        if (s.cwd === p || s.cwd.startsWith(p + "/")) s.cwd = parent(p);
      }
      return OK;
    }
    case "mv": case "cp": {
      if (args.length < 2) return fail(`${cmd}: missing file operand`);
      const dst = P(args[args.length - 1]);
      for (const t of args.slice(0, -1)) {
        const src = P(t);
        if (!exists(s, src)) return fail(`${cmd}: cannot stat '${t}': No such file or directory`);
        const target = isDir(s, dst) ? `${dst === "/" ? "" : dst}/${base(src)}` : dst;
        if (isDir(s, src) && cmd === "cp" && !/r|R/.test(flags)) return fail(`cp: -r not specified; omitting directory '${t}'`);
        if (!exists(s, parent(target))) return fail(`${cmd}: cannot move to '${args[args.length - 1]}': No such file or directory`);
        for (const k of [src, ...under(s, src)]) { s.fs[target + k.slice(src.length)] = s.fs[k]; if (cmd === "mv") delete s.fs[k]; }
      }
      return OK;
    }
    case "chmod": {
      if (args.length < 2) return fail("chmod: missing operand");
      const p = P(args[1]);
      if (!exists(s, p)) return fail(`chmod: cannot access '${args[1]}': No such file or directory`);
      const e = chmod(s, args[0], p);
      return e ? fail(e) : OK;
    }
    case "find": {
      const start = P(args[0] && !args[0].startsWith("-") ? args[0] : ".");
      const ni = a.indexOf("-name"), ti = a.indexOf("-type");
      const re = ni >= 0 ? glob(a[ni + 1] ?? "*") : null, ty = ti >= 0 ? a[ti + 1] : "";
      if (!exists(s, start)) return fail(`find: '${args[0]}': No such file or directory`);
      const rows = [start, ...under(s, start)].sort().filter((k) => (!re || re.test(base(k))) && (ty === "f" ? !isDir(s, k) : ty === "d" ? isDir(s, k) : true));
      const arg = args[0] && !args[0].startsWith("-") ? args[0] : ".";
      const shown = rows.map((k) => (arg.startsWith("/") || arg.startsWith("~") ? k : arg.replace(/\/$/, "") + k.slice(start.length)));
      return text(shown.join("\n") + (shown.length ? "\n" : ""));
    }
    case "git": return git(s, a);
    case "nmap": case "masscan": case "hydra": case "medusa": case "patator": case "john": case "hashcat": case "sqlmap": case "nikto": case "gobuster":
    case "dirb": case "ffuf": case "wfuzz": case "msfconsole": case "msfvenom": case "aircrack-ng": case "tcpdump": case "tshark": case "wireshark":
    case "nc": case "ncat": case "netcat": case "telnet": case "ftp": case "scp": case "sftp": case "ping": case "traceroute": case "dig": case "nslookup": case "whois":
    case "crackmapexec": case "responder": case "ettercap": case "bettercap": case "burpsuite": case "setoolkit": case "metasploit":
      return fail(`${cmd}: blocked. This practice terminal is offline and cannot scan, crack or connect to anything.`);
    case "sudo": case "apt": case "apt-get": case "ssh": case "curl": case "wget": case "vim": case "nano": case "python": case "python3": case "node": case "gcc":
      return fail(`${cmd}: not available in this practice terminal. It teaches the basic commands safely.`);
    default: return fail(`${cmd}: command not found. Type help to see what works here.`);
  }
}

/** Run one line (with && chains, pipes and > redirects). Mutates the session. */
export function run(s: Session, line: string): Out {
  let out = "", err = "", clear = false;
  for (const chain of splitTop(line.trim(), "&&")) {
    let piped: string | null = null;
    let last: Out = OK;
    const segs = splitTop(chain, "|");
    for (let i = 0; i < segs.length; i++) {
      const w = words(segs[i]);
      if (!w.length) continue;
      let target: string | null = null, append = false;
      const ri = w.findIndex((x) => x === ">" || x === ">>");
      if (ri >= 0) { append = w[ri] === ">>"; target = w[ri + 1] ?? null; w.splice(ri, 2); }
      last = one(s, w, piped);
      if (last.clear) clear = true;
      if (last.err) { err += last.err + "\n"; if (i < segs.length - 1) last = { ...last, out: "" }; }
      if (target) {
        const p = resolve(s.cwd, target);
        if (!exists(s, parent(p)) || isDir(s, p)) { err += `bash: ${target}: No such file or directory\n`; }
        else s.fs[p] = (append ? s.fs[p] ?? "" : "") + last.out;
        last = { ...last, out: "" };
      }
      piped = last.out;
    }
    out += last.out;
    if (err) break;
  }
  return { out, err: err.replace(/\n$/, ""), clear };
}

/** Tab completion: returns the candidates for the last word. */
export function complete(s: Session, line: string): { prefix: string; options: string[] } {
  const m = /(\S*)$/.exec(line)!;
  const word = m[1], first = line.trim().split(/\s+/).length <= 1 && !line.endsWith(" ");
  if (first) {
    const cmds = ["ls", "cd", "pwd", "mkdir", "touch", "cat", "echo", "rm", "mv", "cp", "find", "grep", "wc", "head", "tail", "sort", "chmod", "whoami", "date", "clear", "help", "git", "history"];
    return { prefix: word, options: cmds.filter((c) => c.startsWith(word)) };
  }
  const slash = word.lastIndexOf("/");
  const dirPart = slash >= 0 ? word.slice(0, slash + 1) : "", name = word.slice(slash + 1);
  const d = resolve(s.cwd, dirPart || ".");
  if (!isDir(s, d)) return { prefix: word, options: [] };
  return { prefix: word, options: kids(s, d).filter((k) => base(k).startsWith(name)).map((k) => dirPart + base(k) + (isDir(s, k) ? "/" : "")) };
}

export const promptParts = (s: Session) => ({ path: shortPath(s.cwd), branch: s.git && (s.cwd === s.git.root || s.cwd.startsWith(s.git.root + "/")) ? s.git.branch : "" });
