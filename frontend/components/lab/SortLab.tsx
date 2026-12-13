"use client";

import { useMemo, useState } from "react";
import type { Lang } from "@/lib/lab";
import { CodePanel, Controls, Costs, LangTabs, Message, useLang, useStepper, type Line } from "./kit";

type Algo = "bubble" | "selection" | "insertion";
type Frame = { key: string; arr: number[]; cmp: number[]; swapped: boolean; placed: number[]; msg: string; kind: "info" | "cmp" | "swap" };

const range = (a: number, b: number) => Array.from({ length: Math.max(0, b - a) }, (_, i) => a + i);

function frames(algo: Algo, start: number[]): Frame[] {
  const a = start.slice();
  const n = a.length;
  const F: Frame[] = [];
  const push = (o: Partial<Frame> & { key: string; msg: string }) =>
    F.push({ arr: a.slice(), cmp: [], swapped: false, placed: [], kind: "info", ...o });
  push({ key: "def", msg: "Here is the array before sorting. We will sort it from smallest to largest." });
  if (algo === "bubble") {
    for (let i = 0; i < n - 1; i++) {
      for (let j = 0; j < n - i - 1; j++) {
        const big = a[j] > a[j + 1];
        push({ key: "cmp", kind: "cmp", cmp: [j, j + 1], placed: range(n - i, n), msg: `Compare ${a[j]} and ${a[j + 1]}.${big ? " The left one is bigger, so they swap." : " They are already in order."}` });
        if (big) {
          [a[j], a[j + 1]] = [a[j + 1], a[j]];
          push({ key: "swap", kind: "swap", cmp: [j, j + 1], swapped: true, placed: range(n - i, n), msg: `Swapped. ${a[j + 1]} moves one step to the right.` });
        }
      }
      push({ key: "outer", placed: range(n - i - 1, n), msg: `${a[n - i - 1]} is now in its final place at the end.` });
    }
  } else if (algo === "selection") {
    for (let i = 0; i < n - 1; i++) {
      let m = i;
      for (let j = i + 1; j < n; j++) {
        const less = a[j] < a[m];
        push({ key: "cmp", kind: "cmp", cmp: [j, m], placed: range(0, i), msg: `Compare ${a[j]} with the smallest so far, ${a[m]}.${less ? ` ${a[j]} is smaller, so it is the new smallest.` : " No change."}` });
        if (less) m = j;
      }
      if (m !== i) {
        [a[i], a[m]] = [a[m], a[i]];
        push({ key: "swap", kind: "swap", cmp: [i, m], swapped: true, placed: range(0, i), msg: `Swap the smallest value, ${a[i]}, into position ${i + 1}.` });
      }
      push({ key: "outer", placed: range(0, i + 1), msg: `${a[i]} is now in its final place.` });
    }
  } else {
    for (let i = 1; i < n; i++) {
      let j = i;
      while (j > 0) {
        const bigger = a[j - 1] > a[j];
        push({ key: "cmp", kind: "cmp", cmp: [j - 1, j], placed: [], msg: `Compare ${a[j - 1]} and ${a[j]}.${bigger ? " The left one is bigger, so the new value moves left." : " They are in order, so this value has found its place."}` });
        if (!bigger) break;
        [a[j - 1], a[j]] = [a[j], a[j - 1]];
        push({ key: "swap", kind: "swap", cmp: [j - 1, j], swapped: true, msg: `Swapped. ${a[j - 1]} moves one step to the left.` });
        j--;
      }
      push({ key: "outer", placed: range(0, i + 1), msg: `The first ${i + 1} values are now in order.` });
    }
  }
  push({ key: "def", placed: range(0, n), msg: "Sorted." });
  return F;
}

type T = [string, string][];
const CODE: Record<Algo, Record<Lang, T>> = {
  bubble: {
    python: [["def", "def bubble_sort(a):"], ["def", "    n = len(a)"], ["outer", "    for i in range(n - 1):"], ["inner", "        for j in range(n - i - 1):"], ["cmp", "            if a[j] > a[j + 1]:"], ["swap", "                a[j], a[j + 1] = a[j + 1], a[j]"]],
    javascript: [["def", "function bubbleSort(a) {"], ["def", "  const n = a.length;"], ["outer", "  for (let i = 0; i < n - 1; i++) {"], ["inner", "    for (let j = 0; j < n - i - 1; j++) {"], ["cmp", "      if (a[j] > a[j + 1]) {"], ["swap", "        [a[j], a[j + 1]] = [a[j + 1], a[j]];"], ["", "      }"], ["", "    }"], ["", "  }"], ["", "}"]],
    cpp: [["def", "void bubbleSort(std::vector<int>& a) {"], ["def", "    int n = a.size();"], ["outer", "    for (int i = 0; i < n - 1; i++) {"], ["inner", "        for (int j = 0; j < n - i - 1; j++) {"], ["cmp", "            if (a[j] > a[j + 1]) {"], ["swap", "                std::swap(a[j], a[j + 1]);"], ["", "            }"], ["", "        }"], ["", "    }"], ["", "}"]],
    rust: [["def", "fn bubble_sort(a: &mut Vec<i32>) {"], ["def", "    let n = a.len();"], ["outer", "    for i in 0..n - 1 {"], ["inner", "        for j in 0..n - i - 1 {"], ["cmp", "            if a[j] > a[j + 1] {"], ["swap", "                a.swap(j, j + 1);"], ["", "            }"], ["", "        }"], ["", "    }"], ["", "}"]],
  },
  selection: {
    python: [["def", "def selection_sort(a):"], ["def", "    n = len(a)"], ["outer", "    for i in range(n - 1):"], ["min", "        m = i"], ["inner", "        for j in range(i + 1, n):"], ["cmp", "            if a[j] < a[m]:"], ["cmp", "                m = j"], ["swap", "        a[i], a[m] = a[m], a[i]"]],
    javascript: [["def", "function selectionSort(a) {"], ["def", "  const n = a.length;"], ["outer", "  for (let i = 0; i < n - 1; i++) {"], ["min", "    let m = i;"], ["inner", "    for (let j = i + 1; j < n; j++) {"], ["cmp", "      if (a[j] < a[m]) m = j;"], ["", "    }"], ["swap", "    [a[i], a[m]] = [a[m], a[i]];"], ["", "  }"], ["", "}"]],
    cpp: [["def", "void selectionSort(std::vector<int>& a) {"], ["def", "    int n = a.size();"], ["outer", "    for (int i = 0; i < n - 1; i++) {"], ["min", "        int m = i;"], ["inner", "        for (int j = i + 1; j < n; j++) {"], ["cmp", "            if (a[j] < a[m]) m = j;"], ["", "        }"], ["swap", "        std::swap(a[i], a[m]);"], ["", "    }"], ["", "}"]],
    rust: [["def", "fn selection_sort(a: &mut Vec<i32>) {"], ["def", "    let n = a.len();"], ["outer", "    for i in 0..n - 1 {"], ["min", "        let mut m = i;"], ["inner", "        for j in i + 1..n {"], ["cmp", "            if a[j] < a[m] { m = j; }"], ["", "        }"], ["swap", "        a.swap(i, m);"], ["", "    }"], ["", "}"]],
  },
  insertion: {
    python: [["def", "def insertion_sort(a):"], ["outer", "    for i in range(1, len(a)):"], ["inner", "        j = i"], ["cmp", "        while j > 0 and a[j - 1] > a[j]:"], ["swap", "            a[j - 1], a[j] = a[j], a[j - 1]"], ["swap", "            j -= 1"]],
    javascript: [["def", "function insertionSort(a) {"], ["outer", "  for (let i = 1; i < a.length; i++) {"], ["inner", "    let j = i;"], ["cmp", "    while (j > 0 && a[j - 1] > a[j]) {"], ["swap", "      [a[j - 1], a[j]] = [a[j], a[j - 1]];"], ["swap", "      j--;"], ["", "    }"], ["", "  }"], ["", "}"]],
    cpp: [["def", "void insertionSort(std::vector<int>& a) {"], ["outer", "    for (size_t i = 1; i < a.size(); i++) {"], ["inner", "        size_t j = i;"], ["cmp", "        while (j > 0 && a[j - 1] > a[j]) {"], ["swap", "            std::swap(a[j - 1], a[j]);"], ["swap", "            j--;"], ["", "        }"], ["", "    }"], ["", "}"]],
    rust: [["def", "fn insertion_sort(a: &mut Vec<i32>) {"], ["outer", "    for i in 1..a.len() {"], ["inner", "        let mut j = i;"], ["cmp", "        while j > 0 && a[j - 1] > a[j] {"], ["swap", "            a.swap(j - 1, j);"], ["swap", "            j -= 1;"], ["", "        }"], ["", "    }"], ["", "}"]],
  },
};
const NAMES: Record<Algo, string> = { bubble: "Bubble sort", selection: "Selection sort", insertion: "Insertion sort" };
const EXT: Record<Lang, string> = { python: "py", javascript: "js", cpp: "cpp", rust: "rs" };
const SETS = ["5, 2, 8, 1, 9, 3, 6", "7, 3, 9, 2, 6, 1, 8", "4, 9, 1, 7, 3, 8, 2", "9, 8, 7, 6, 5, 4, 3"];

function parse(text: string): number[] | null {
  const v = text.split(/[\s,]+/).filter(Boolean).map((x) => parseInt(x, 10));
  if (v.length < 2 || v.length > 10 || v.some((x) => !Number.isFinite(x) || x < 1 || x > 99)) return null;
  return v;
}

export default function SortLab() {
  const [lang, setLang] = useLang();
  const [algo, setAlgo] = useState<Algo>("bubble");
  const [text, setText] = useState(SETS[0]);
  const [seed, setSeed] = useState(0);
  const start = useMemo(() => parse(text) ?? parse(SETS[0])!, [text]);
  const F = useMemo(() => frames(algo, start), [algo, start]);
  const st = useStepper(F.length, 7);
  const f = F[st.step];
  const bad = parse(text) === null;
  const lines: Line[] = CODE[algo][lang].map(([key, t]) => ({ key, text: t }));
  const max = Math.max(...start);
  let cmps = 0, swaps = 0;
  for (let k = 0; k <= st.step; k++) { if (F[k].kind === "cmp") cmps++; if (F[k].kind === "swap") swaps++; }
  const fileBase = algo === "bubble" ? "bubble_sort" : algo === "selection" ? "selection_sort" : "insertion_sort";

  function reset(nextText: string, nextAlgo: Algo = algo) {
    st.stop();
    st.go(0);
    setText(nextText);
    setAlgo(nextAlgo);
  }

  return (
    <>
      <div className="lab-tabs" role="tablist" aria-label="Algorithm">
        {(Object.keys(NAMES) as Algo[]).map((a) => (
          <button key={a} role="tab" aria-selected={a === algo} className={`lab-tab${a === algo ? " on" : ""}`} onClick={() => reset(text, a)}>{NAMES[a]}</button>
        ))}
      </div>
      <LangTabs lang={lang} onChange={setLang} />
      <div className="lab-split">
        <CodePanel lang={lang} file={`${fileBase}.${EXT[lang]}`} lines={lines} active={f.key}>
          <div className="lab-try">
            <span>Your numbers</span>
            <input className="wide" aria-label="Numbers to sort" value={text} onChange={(e) => reset(e.target.value)} aria-invalid={bad} />
            <button onClick={() => { const n = (seed + 1) % SETS.length; setSeed(n); reset(SETS[n]); }}>Shuffle</button>
          </div>
          {bad && <p className="lab-warn">Use 2 to 10 whole numbers from 1 to 99, separated by commas.</p>}
          <div className="lab-stats"><span>Comparisons <b>{cmps}</b></span><span>Swaps <b className="amber">{swaps}</b></span></div>
        </CodePanel>
        <section className="lab-pane lab-vis" aria-label="Picture">
          <div className="lab-ph">
            <b>Picture</b>
            <span className="lab-legend"><i className="c-cmp" />Comparing<i className="c-swap" />Swapped<i className="c-done" />In place<i className="c-idle" />Not checked</span>
          </div>
          <div className="lab-stage lab-bars" role="img" aria-label={`Array: ${f.arr.join(", ")}`}>
            {f.arr.map((v, i) => {
              const cls = f.cmp.includes(i) ? (f.swapped ? "swap" : "cmp") : f.placed.includes(i) ? "done" : "idle";
              return (
                <div key={i} className="lab-bar-wrap">
                  <span className="lab-bar-v">{v}</span>
                  <div className={`lab-bar ${cls}`} style={{ height: `${Math.max(8, (v / max) * 100)}%` }} />
                </div>
              );
            })}
          </div>
          <Message step={st.step} total={F.length}>{f.msg}</Message>
          <Controls st={st} />
        </section>
      </div>
      <Costs items={[
        { op: "Bubble sort", big: "O(n²)", text: "Swaps neighbours again and again. Simple to read, slow on big lists." },
        { op: "Selection sort", big: "O(n²)", text: "Finds the smallest value each round. Makes very few swaps." },
        { op: "Insertion sort", big: "O(n²)", text: "Good on lists that are almost sorted already, where it can be close to O(n)." },
      ]} />
    </>
  );
}
