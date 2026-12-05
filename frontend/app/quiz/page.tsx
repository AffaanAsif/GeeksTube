"use client";

import { Suspense, useEffect, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { getQuiz } from "@/lib/api";
import type { QuizQuestion } from "@/lib/types";

const LEVELS = ["beginner", "intermediate", "advanced"];

function Quiz() {
  const sp = useSearchParams();
  const router = useRouter();
  const topic = (sp.get("topic") ?? "").trim();
  const [level, setLevel] = useState("beginner");
  const [input, setInput] = useState(topic);
  const [qs, setQs] = useState<QuizQuestion[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [picked, setPicked] = useState<Record<number, number>>({});
  const [done, setDone] = useState(false);

  useEffect(() => {
    setInput(topic);
    if (topic.length < 2) return;
    let cancelled = false;
    setQs(null); setError(null); setPicked({}); setDone(false);
    getQuiz(topic, level).then((d) => !cancelled && setQs(d.questions)).catch((e: Error) => !cancelled && setError(e.message));
    return () => { cancelled = true; };
  }, [topic, level]);

  const score = qs ? qs.filter((q, i) => picked[i] === q.answer).length : 0;

  return (
    <div className="quiz">
      <div className="section-head"><h2>Test yourself</h2><span>Questions written by AI for any topic</span></div>
      <form onSubmit={(e) => { e.preventDefault(); if (input.trim().length >= 2) router.push(`/quiz?topic=${encodeURIComponent(input.trim())}`); }}
            style={{ display: "flex", gap: 8, flexWrap: "wrap", marginBottom: 16 }}>
        <input aria-label="Quiz topic" className="pill" style={{ minWidth: 260 }} value={input} onChange={(e) => setInput(e.target.value)} placeholder="A topic, for example Docker networking" />
        <select aria-label="Level" className="pill" value={level} onChange={(e) => setLevel(e.target.value)}>
          {LEVELS.map((l) => <option key={l} value={l}>{l}</option>)}
        </select>
        <button className="pill on" type="submit">Make quiz</button>
      </form>

      {topic.length < 2 && <p className="sub">Type a topic and get 5 questions. Wrong answers come with an explanation.</p>}
      {topic.length >= 2 && !qs && !error && <p className="sub">Writing questions about {topic}...</p>}
      {error && <div className="empty"><h2>No quiz this time</h2><p className="error">{error}</p></div>}

      {qs?.map((q, i) => (
        <div className="ev" key={i} style={{ marginBottom: 12 }}>
          <p style={{ margin: "0 0 8px", fontWeight: 500 }}>{i + 1}. {q.q}</p>
          {q.options.map((o, j) => {
            const chosen = picked[i] === j;
            const right = done && j === q.answer;
            const wrong = done && chosen && j !== q.answer;
            return (
              <button key={j} type="button" className={`chip${chosen ? " on" : ""}`} disabled={done}
                style={{ display: "block", width: "100%", textAlign: "left", margin: "4px 0", outline: right ? "2px solid #2e7d32" : wrong ? "2px solid #c62828" : undefined }}
                onClick={() => setPicked((p) => ({ ...p, [i]: j }))}>
                {o}
              </button>
            );
          })}
          {done && <p className="sub" style={{ margin: "8px 0 0" }}>{picked[i] === q.answer ? "Correct. " : "Not quite. "}{q.why}</p>}
        </div>
      ))}

      {qs && !done && (
        <button className="pill on" disabled={Object.keys(picked).length < qs.length} onClick={() => setDone(true)}>Check answers</button>
      )}
      {qs && done && (
        <div className="notice">
          You got {score} of {qs.length}. {score === qs.length ? "Perfect." : "Watch the videos on this topic, then try again."}
          {" "}<button className="pill" onClick={() => router.push(`/results?q=${encodeURIComponent(topic)}`)}>Find videos</button>
        </div>
      )}
    </div>
  );
}

export default function QuizPage() {
  return <Suspense fallback={null}><Quiz /></Suspense>;
}
