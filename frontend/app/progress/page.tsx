"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { dayKey, getActivity, getAllNotes, getGoal, setGoal, streak, type Activity } from "@/lib/store";

const DAYS = 7;

export default function ProgressPage() {
  const [act, setAct] = useState<Activity[] | null>(null);
  const [goal, setGoalState] = useState(30);
  const [notes, setNotes] = useState<Record<string, { text: string; title: string }>>({});

  useEffect(() => {
    setAct(getActivity());
    setGoalState(getGoal());
    setNotes(getAllNotes());
  }, []);

  if (!act) return null;

  const today = dayKey();
  const week = Array.from({ length: DAYS }, (_, i) => {
    const d = new Date();
    d.setDate(d.getDate() - (DAYS - 1 - i));
    const key = dayKey(d);
    return { key, label: d.toLocaleDateString(undefined, { weekday: "short" }), min: act.filter((a) => a.day === key).reduce((s, a) => s + a.minutes, 0) };
  });
  const todayMin = week[DAYS - 1].min;
  const total = act.reduce((s, a) => s + a.minutes, 0);
  const max = Math.max(goal, ...week.map((w) => w.min), 1);
  const noteList = Object.entries(notes);
  const recent = [...act].reverse().slice(0, 8);

  return (
    <div className="progress">
      <div className="section-head"><h2>My progress</h2><span>Stored in this browser only</span></div>

      <div className="stats">
        <div className="stat"><b>{streak(act)}</b><span>day streak</span></div>
        <div className="stat"><b>{todayMin}/{goal}</b><span>minutes today</span></div>
        <div className="stat"><b>{act.length}</b><span>videos watched</span></div>
        <div className="stat"><b>{Math.round(total / 60 * 10) / 10}</b><span>hours learned</span></div>
      </div>

      <label className="sub" htmlFor="goal">Daily goal: </label>
      <select id="goal" className="pill" value={goal} onChange={(e) => { const g = Number(e.target.value); setGoal(g); setGoalState(g); }}>
        {[15, 30, 45, 60, 90, 120].map((m) => <option key={m} value={m}>{m} minutes</option>)}
      </select>
      {todayMin >= goal && <p className="notice" style={{ marginTop: 12 }}>Goal reached for {today}. Nice work.</p>}

      <h3 style={{ margin: "24px 0 8px" }}>This week</h3>
      <div className="bars" role="img" aria-label="Minutes learned in each of the last 7 days">
        {week.map((w) => (
          <div className="bar-col" key={w.key}>
            <span className="sub small">{w.min}</span>
            <div className="bar" style={{ height: `${Math.max(4, (w.min / max) * 120)}px`, opacity: w.key === today ? 1 : 0.6 }} />
            <span className="sub small">{w.label}</span>
          </div>
        ))}
      </div>

      {recent.length > 0 && (
        <>
          <h3 style={{ margin: "24px 0 8px" }}>Recently watched</h3>
          <ul className="plain">
            {recent.map((a, i) => (
              <li key={i}><Link href={`/watch?v=${encodeURIComponent(a.id)}`}>{a.title}</Link> <span className="sub small">· {a.day} · {a.minutes} min</span></li>
            ))}
          </ul>
        </>
      )}

      <h3 style={{ margin: "24px 0 8px" }}>My notes ({noteList.length})</h3>
      {noteList.length === 0 && <p className="sub">Write notes under any video and they collect here.</p>}
      {noteList.map(([id, n]) => (
        <div className="ev" key={id}>
          <div className="ev-top"><Link href={`/watch?v=${encodeURIComponent(id)}`}>{n.title}</Link></div>
          <p style={{ margin: 0, whiteSpace: "pre-wrap" }}>{n.text}</p>
        </div>
      ))}
      {noteList.length > 0 && (
        <button className="pill" onClick={() => {
          const md = noteList.map(([, n]) => `## ${n.title}\n\n${n.text}\n`).join("\n");
          const url = URL.createObjectURL(new Blob([md], { type: "text/markdown" }));
          const a = document.createElement("a");
          a.href = url; a.download = "geekstube-notes.md"; a.click();
          URL.revokeObjectURL(url);
        }}>Download notes (.md)</button>
      )}
    </div>
  );
}
