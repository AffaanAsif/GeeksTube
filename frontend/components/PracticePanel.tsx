"use client";

import { useState } from "react";
import CodeTerminal from "@/components/CodeTerminal";
import { getPractice } from "@/lib/api";
import type { PracticeProblem } from "@/lib/types";

const LANGS: [string, string][] = [
  ["", "Match the video"], ["python", "Python"], ["javascript", "JavaScript"], ["cpp", "C++"], ["java", "Java"], ["c", "C"],
  ["go", "Go"], ["rust", "Rust"], ["csharp", "C#"], ["php", "PHP"], ["ruby", "Ruby"], ["typescript", "TypeScript"],
];

/** Practice problems for one video or one topic, next to the player. Nothing loads until the learner asks. */
export default function PracticePanel({ videoId, topic, compact }: { videoId?: string; topic?: string; compact?: boolean }) {
  const [open, setOpen] = useState(!compact);
  const [lang, setLang] = useState("");
  const [probs, setProbs] = useState<PracticeProblem[] | null>(null);
  const [idx, setIdx] = useState(0);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const scope = videoId ?? topic ?? "";

  const load = async (l = lang) => {
    setBusy(true); setError(null); setProbs(null); setIdx(0);
    try {
      const d = await getPractice({ videoId, topic, lang: l, n: 3 });
      setProbs(d.problems);
    } catch (e) {
      setError((e as Error).message);
    }
    setBusy(false);
  };

  if (!open) {
    return <button className="pill on practice-open" onClick={() => { setOpen(true); void load(); }}>Practice what you learned</button>;
  }

  return (
    <section className={`practice${compact ? " compact" : ""}`} aria-label="Code practice">
      <div className="practice-head">
        <h2>Practice</h2>
        <select aria-label="Language" className="pill" value={lang} onChange={(e) => { setLang(e.target.value); void load(e.target.value); }}>
          {LANGS.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
        </select>
        {compact && <button className="term-link" onClick={() => setOpen(false)}>Close</button>}
      </div>
      {!probs && !busy && !error && <button className="pill on" onClick={() => load()}>Make problems</button>}
      {busy && <p className="sub">Writing problems{scope ? "" : ""}...</p>}
      {error && <p className="error">{error}</p>}
      {probs && probs.length > 0 && (
        <>
          <div className="term-tabs">
            {probs.map((p, i) => <button key={p.id} className={`chip${i === idx ? " on" : ""}`} onClick={() => setIdx(i)}>{i + 1}. {p.title}</button>)}
          </div>
          <CodeTerminal problem={probs[idx]} scope={scope} />
        </>
      )}
    </section>
  );
}
