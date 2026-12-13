"use client";

import { useMemo, useState } from "react";
import type { Lang } from "@/lib/lab";
import { CodePanel, Controls, Costs, LangTabs, Message, useLang, useStepper, type Line } from "./kit";

type Test = { s: string; expect: boolean };
const BASE: Test[] = [
  { s: "level", expect: true },
  { s: "Level", expect: true },
  { s: "race car", expect: true },
  { s: "", expect: true },
];
const MAX_TESTS = 9;

function normalise(s: string, fixed: boolean) {
  const lower = s.toLowerCase();
  return fixed ? lower.replace(/ /g, "") : lower;
}
const reverse = (s: string) => Array.from(s).reverse().join("");

type Frame = { key: string; i: number; s: string; proc: string; rev: string; got: boolean; pass: boolean; expect: boolean; msg: string };

function frames(tests: Test[], fixed: boolean): Frame[] {
  const F: Frame[] = [{ key: "fn", i: -1, s: "", proc: "", rev: "", got: false, pass: true, expect: true,
    msg: `${tests.length} tests are ready. Nothing has run yet. Press play to run them one by one.` }];
  let passed = 0;
  tests.forEach((t, i) => {
    const proc = normalise(t.s, fixed);
    const rev = reverse(proc);
    const got = proc === rev;
    const pass = got === t.expect;
    if (pass) passed++;
    F.push({ key: `t${i}`, i, s: t.s, proc, rev, got, pass, expect: t.expect, msg: pass
      ? `Test ${i + 1} passes: the function returned ${got ? "True" : "False"}, which is what the test expects.`
      : `Test ${i + 1} fails: the function returned ${got ? "True" : "False"} but the test expects ${t.expect ? "True" : "False"}. ${
          !fixed && /\s/.test(t.s) ? "The space is part of the string, so reversing it moves the space and the letters no longer line up. Strip the spaces first." : "Compare the two rows to see where they differ."}` });
  });
  F.push({ key: "", i: -2, s: "", proc: "", rev: "", got: true, pass: passed === tests.length, expect: true,
    msg: passed === tests.length ? `All ${tests.length} tests pass.` : `${passed} passed, ${tests.length - passed} failed. Read the failing test, fix the function, and run again.` });
  return F;
}

function fn(lang: Lang, fixed: boolean): string[] {
  if (lang === "python") return ["def is_palindrome(s):", "    s = s.lower()", ...(fixed ? ['    s = s.replace(" ", "")'] : []), "    return s == s[::-1]"];
  if (lang === "javascript") return ["function isPalindrome(s) {", "  s = s.toLowerCase();", ...(fixed ? ['  s = s.replaceAll(" ", "");'] : []), '  return s === [...s].reverse().join("");', "}"];
  if (lang === "cpp") return ["bool isPalindrome(std::string s) {", "    for (auto& c : s) c = std::tolower(c);", ...(fixed ? ["    s.erase(std::remove(s.begin(), s.end(), ' '), s.end());"] : []), "    return s == std::string(s.rbegin(), s.rend());", "}"];
  return ["fn is_palindrome(s: &str) -> bool {", "    let s = s.to_lowercase();", ...(fixed ? ['    let s = s.replace(" ", "");'] : []), "    s.chars().eq(s.chars().rev())", "}"];
}
function assertLine(lang: Lang, t: Test): string {
  const q = `"${t.s}"`;
  const bang = t.expect ? "" : "!";
  if (lang === "python") return `assert ${t.expect ? "" : "not "}is_palindrome(${q})`;
  if (lang === "javascript") return `console.assert(${bang}isPalindrome(${q}));`;
  if (lang === "cpp") return `assert(${bang}isPalindrome(${q}));`;
  return `assert!(${bang}is_palindrome(${q}));`;
}
const FILE: Record<Lang, string> = { python: "palindrome_test.py", javascript: "palindrome.test.js", cpp: "palindrome_test.cpp", rust: "palindrome.rs" };

function Chars({ text, other, label }: { text: string; other: string; label: string }) {
  const a = Array.from(text), b = Array.from(other);
  return (
    <div className="lab-chars" aria-label={label}>
      {a.length === 0 ? <span className="lab-empty">(empty string)</span> : a.map((c, i) => (
        <span key={i} className={`lab-ch${c !== b[i] ? " diff" : ""}`}>{c === " " ? "␣" : c}</span>
      ))}
    </div>
  );
}

export default function TestLab() {
  const [lang, setLang] = useLang();
  const [fixed, setFixed] = useState(false);
  const [extra, setExtra] = useState<Test[]>([]);
  const [text, setText] = useState("madam");
  const [expect, setExpect] = useState("yes");
  const tests = useMemo(() => [...BASE, ...extra], [extra]);
  const F = useMemo(() => frames(tests, fixed), [tests, fixed]);
  const st = useStepper(F.length, 3);
  const f = F[st.step];

  const code = fn(lang, fixed);
  const lines: Line[] = [
    ...code.map((text) => ({ key: "fn", text })),
    { key: "", text: "" },
    ...tests.map((t, i) => ({ key: `t${i}`, text: assertLine(lang, t) })),
  ];
  const failing = f.i >= 0 && !f.pass;

  function addTest() {
    const s = text.replace(/["\\]/g, "").slice(0, 24);
    if (tests.length >= MAX_TESTS) return;
    st.stop();
    setExtra([...extra, { s, expect: expect === "yes" }]);
    st.go(tests.length + 1);
  }
  function setFix(v: boolean) { st.stop(); setFixed(v); st.go(0); }
  const passedCount = F.slice(1, st.step + 1).filter((x) => x.i >= 0 && x.pass).length;
  const failedCount = F.slice(1, st.step + 1).filter((x) => x.i >= 0 && !x.pass).length;

  return (
    <>
      <LangTabs lang={lang} onChange={setLang} />
      <div className="lab-split">
        <CodePanel lang={lang} file={FILE[lang]} lines={lines} active={f.key} bad={failing}>
          <div className="lab-try">
            <button className={fixed ? "ghost" : ""} onClick={() => setFix(!fixed)}>{fixed ? "Undo the fix" : "Show the fix"}</button>
          </div>
          <div className="lab-try">
            <span>Add a test</span>
            <input className="wide" aria-label="Text to test" value={text} onChange={(e) => setText(e.target.value)} maxLength={24} />
            <select aria-label="Expected result" value={expect} onChange={(e) => setExpect(e.target.value)}>
              <option value="yes">is a palindrome</option>
              <option value="no">is not</option>
            </select>
            <button onClick={addTest} disabled={tests.length >= MAX_TESTS}>Add</button>
            <button className="ghost" onClick={() => { setExtra([]); st.go(0); st.stop(); }}>Reset</button>
          </div>
        </CodePanel>
        <section className="lab-pane lab-vis" aria-label="Test runner">
          <div className="lab-ph"><b>Test runner</b><span><b className="green">{passedCount} passed</b> <b className="red">{failedCount} failed</b></span></div>
          <ul className="lab-runner">
            {tests.map((t, i) => {
              const done = st.step >= i + 1;
              const r = F[i + 1];
              return (
                <li key={i} className={`${done ? (r.pass ? "ok" : "fail") : ""}${f.i === i ? " now" : ""}`}>
                  <span className="lab-ico" aria-hidden="true">{done ? (r.pass ? "✓" : "✕") : "•"}</span>
                  <code>test_{i + 1}: {t.expect ? "" : "not "}is_palindrome({JSON.stringify(t.s)})</code>
                  <span className="lab-res">{done ? (r.pass ? "passed" : "failed") : "waiting"}</span>
                </li>
              );
            })}
          </ul>
          {f.i >= 0 && (
            <div className={`lab-detail${f.pass ? "" : " fail"}`}>
              <div className="lab-detail-head">{f.pass ? "PASSED" : "FAILED"} · test_{f.i + 1}</div>
              <div className="lab-exp"><span>expected <b>{f.expect ? "True" : "False"}</b></span><span>got <b className={f.pass ? "green" : "red"}>{f.got ? "True" : "False"}</b></span></div>
              <small>The text, after the function cleans it up</small>
              <Chars text={f.proc} other={f.rev} label="Cleaned text" />
              <small>The same text, reversed</small>
              <Chars text={f.rev} other={f.proc} label="Reversed text" />
            </div>
          )}
          <Message step={st.step} total={F.length}>{f.msg}</Message>
          <Controls st={st} />
        </section>
      </div>
      <Costs items={[
        { op: "Arrange", big: "Set up", text: "Pick an input and say what you expect the function to return." },
        { op: "Act", big: "Run", text: "Call the function with that input and look at what it gives back." },
        { op: "Assert", big: "Compare", text: "If the result is not what you expected, the test fails and shows you both values." },
      ]} />
    </>
  );
}
