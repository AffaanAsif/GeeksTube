// Small guided tasks for the practice terminal, and plain-words explanations of shell commands.
// Each task checks the practice session (files, Git) or the lines the learner typed.

import { HOME, type Session } from "@/lib/shell";
import type { Mode } from "@/lib/termtopic";

export type Task = { text: string; hint: string; done: (s: Session, hist: string[]) => boolean };

const has = (h: string[], re: RegExp) => h.some((l) => re.test(l));
const file = (s: Session, name: string) => Object.keys(s.fs).find((k) => k.endsWith("/" + name) && s.fs[k] !== null);

export const TASKS: Record<Mode, Task[]> = {
  bash: [
    { text: "Make a folder called lab", hint: "mkdir lab", done: (s) => s.fs[HOME + "/lab"] === null },
    { text: "Go into it", hint: "cd lab", done: (s) => s.cwd.endsWith("/lab") },
    { text: "Create hello.txt with a message inside", hint: 'echo "hello" > hello.txt', done: (s) => { const k = file(s, "hello.txt"); return !!k && (s.fs[k] ?? "").length > 0; } },
    { text: "Show what is inside hello.txt", hint: "cat hello.txt", done: (_s, h) => has(h, /\bcat\s+\S*hello\.txt/) },
    { text: "Search a file for a word", hint: "grep linux ~/notes.txt", done: (_s, h) => has(h, /\bgrep\b/) },
    { text: "Make hello.txt executable", hint: "chmod +x hello.txt, then ls -l", done: (s) => { const k = file(s, "hello.txt"); return !!k && (Number((s.modes[k] ?? "")[0]) & 1) === 1; } },
  ],
  git: [
    { text: "Start a repository", hint: "mkdir demo && cd demo, then git init", done: (s) => !!s.git },
    { text: "Create a file and stage it", hint: 'echo "hi" > a.txt, then git add .', done: (s) => !!s.git && Object.keys(s.git.index).length > 0 },
    { text: "Make your first commit", hint: 'git commit -m "first"', done: (s) => !!s.git && Object.keys(s.git.commits).length >= 1 },
    { text: "Create a branch and switch to it", hint: "git switch -c feature", done: (s) => !!s.git && s.git.branch !== "main" && Object.keys(s.git.heads).length > 1 },
    { text: "Commit a change on that branch", hint: "Edit a file, git add ., then git commit -m ...", done: (s) => !!s.git && Object.keys(s.git.commits).length >= 2 },
    { text: "Look at your history", hint: "git log --oneline", done: (_s, h) => has(h, /\bgit\s+log\b/) },
  ],
  python: [
    { text: "Print a message", hint: 'print("hello")', done: (_s, h) => has(h, /\bprint\s*\(/) },
    { text: "Store a value in a variable", hint: "age = 20", done: (_s, h) => has(h, /^\s*[A-Za-z_]\w*\s*=[^=]/) },
    { text: "Make a list", hint: "nums = [1, 2, 3]", done: (_s, h) => has(h, /\[[^\]]*\]/) },
    { text: "Loop over it", hint: "for n in nums:", done: (_s, h) => has(h, /^\s*for\s+\w+\s+in\b/) },
    { text: "Write a function", hint: "def double(x):", done: (_s, h) => has(h, /^\s*def\s+\w+\s*\(/) },
  ],
  javascript: [
    { text: "Log a message", hint: 'console.log("hello")', done: (_s, h) => has(h, /console\.log\s*\(/) },
    { text: "Store a value", hint: "const name = \"Ada\"", done: (_s, h) => has(h, /^\s*(const|let|var)\s+\w+/) },
    { text: "Make an array", hint: "const nums = [1, 2, 3]", done: (_s, h) => has(h, /\[[^\]]*\]/) },
    { text: "Transform it with map", hint: "nums.map((n) => n * 2)", done: (_s, h) => has(h, /\.(map|filter|reduce)\s*\(/) },
    { text: "Write a function", hint: "const double = (x) => x * 2", done: (_s, h) => has(h, /=>|\bfunction\b/) },
  ],
  sql: [
    { text: "Read every row of courses", hint: "SELECT * FROM courses;", done: (_s, h) => has(h, /select\s+\*\s+from\s+courses/i) },
    { text: "Filter with WHERE", hint: "SELECT title FROM courses WHERE hours > 5;", done: (_s, h) => has(h, /\bwhere\b/i) },
    { text: "Sort the result", hint: "SELECT * FROM courses ORDER BY hours DESC;", done: (_s, h) => has(h, /order\s+by/i) },
    { text: "Count or average something", hint: "SELECT COUNT(*), AVG(hours) FROM courses;", done: (_s, h) => has(h, /\b(count|avg|sum|max|min)\s*\(/i) },
    { text: "Add a row", hint: "INSERT INTO courses VALUES (6, 'Rust', 9, 'advanced');", done: (_s, h) => has(h, /insert\s+into/i) },
  ],
};

const WORDS: Record<string, string> = {
  ls: "ls lists the files and folders here. -l shows details, -a shows hidden ones.",
  cd: "cd moves you into another folder. cd .. goes up one, cd alone goes home.",
  pwd: "pwd prints the folder you are in right now.",
  mkdir: "mkdir makes a new folder. -p makes the parents too.",
  touch: "touch creates an empty file, or does nothing if it already exists.",
  cat: "cat prints a file on the screen.",
  echo: "echo prints text. With > it writes that text into a file instead.",
  rm: "rm deletes files. -r deletes a folder and everything inside it. There is no undo.",
  mv: "mv moves or renames a file or folder.",
  cp: "cp copies a file. -r copies a folder.",
  find: "find searches for files by name, for example find . -name \"*.txt\".",
  grep: "grep prints the lines that contain a word. -i ignores capital letters.",
  wc: "wc counts lines, words and characters. -l counts only lines.",
  head: "head shows the first lines of a file. -n 3 shows three.",
  tail: "tail shows the last lines of a file.",
  sort: "sort puts lines in alphabetical order.",
  chmod: "chmod changes who may read, write or run a file. +x makes it runnable.",
  clear: "clear wipes the screen. Ctrl+L does the same.",
};
const GIT: Record<string, string> = {
  init: "git init turns the current folder into a Git repository.",
  add: "git add moves your changes into the staging area, ready for a commit.",
  commit: "git commit saves everything staged as one snapshot with a message.",
  status: "git status shows what changed and what is staged.",
  log: "git log lists the commits, newest first.",
  diff: "git diff shows the lines you changed but have not staged yet.",
  branch: "git branch lists branches, or makes a new one.",
  checkout: "git checkout switches to another branch (or makes one with -b).",
  switch: "git switch changes branch. -c makes a new one.",
  push: "git push uploads your commits to a remote like GitHub.",
};

/** A plain-words explanation of one typed line, or null when there is nothing to say. */
export function explainCmd(line: string): string | null {
  const w = line.trim().split(/\s+/);
  if (w[0] === "git" && w[1]) return GIT[w[1]] ?? null;
  return WORDS[w[0]] ?? null;
}
