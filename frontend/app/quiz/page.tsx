"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { getQuiz } from "@/lib/api";
import type { QuizQuestion } from "@/lib/types";

const LEVELS = ["beginner", "intermediate", "advanced"];

function Quiz() {
  const sp = useSearchParams();
  const router = useRouter();
  const topic = (sp.get("topic") ?? "").trim();
  const [level, setLevel] = useState("beginner");
  const [n, setN] = useState(5);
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
    getQuiz(topic, level, n).then((d) => !cancelled && setQs(d.questions)).catch((e: Error) => !cancelled && setError(e.message));
    return () => { cancelled = true; };
  }, [topic, level, n]);

  const score = qs ? qs.filter((q, i) => picked[i] === q.answer).length : 0;

  return (
    <div className="quiz">
      <div className="section-head"><h1>Programming quizzes</h1><span>Questions written by AI for any topic</span></div>
      <form className="qform" onSubmit={(e) => { e.preventDefault(); if (input.trim().length >= 2) router.push(`/quiz?topic=${encodeURIComponent(input.trim())}`); }}>
        <input aria-label="Quiz topic" className="pill" value={input} onChange={(e) => setInput(e.target.value)} placeholder="A topic, for example Docker networking" />
        <div className="seg" role="radiogroup" aria-label="Level">
          {LEVELS.map((l) => (
            <button key={l} type="button" role="radio" aria-checked={l === level} className={l === level ? "on" : ""} onClick={() => setLevel(l)}>{l}</button>
          ))}
        </div>
        <select aria-label="Number of questions" className="pill" value={n} onChange={(e) => setN(Number(e.target.value))}>
          {[3, 5, 7, 10].map((c) => <option key={c} value={c}>{c} questions</option>)}
        </select>
        <button className="pill on" type="submit">Make quiz</button>
      </form>

      {topic.length < 2 && (
        <>
          <p className="sub">Type a topic, pick how many questions you want, and take the quiz. Wrong answers come with an explanation.</p>
          <h2>How the quizzes work</h2>
          <p>Pick a topic, a level and the number of questions. An AI model writes multiple-choice questions on the spot, so they can contain mistakes. After you check your answers, each wrong one comes with a short explanation.</p>
          <p>Want to learn first? Start with a <Link href="/roadmaps">roadmap</Link>, read a <Link href="/learn">topic guide</Link>, or find <Link href="/courses">full free courses</Link>. Then come back and test yourself.</p>
        </>
      )}
      {topic.length >= 2 && !qs && !error && <p className="sub">Writing questions about {topic}...</p>}
      {error && <div className="empty"><h2>No quiz this time</h2><p className="error">{error}</p></div>}

      {qs?.map((q, i) => (
        <div className="ev" key={i} style={{ marginBottom: 12 }}>
          <p style={{ margin: "0 0 10px", fontWeight: 500 }}>{i + 1}. {q.q}</p>
          {q.options.map((o, j) => {
            const chosen = picked[i] === j;
            const right = done && j === q.answer;
            const wrong = done && chosen && j !== q.answer;
            return (
              <button key={j} type="button" disabled={done}
                className={`opt${chosen ? " on" : ""}${right ? " right" : ""}${wrong ? " wrong" : ""}`}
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
  return <Quiz />;
}
