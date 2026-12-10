"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import "../progress.css";
import ContinueRow from "@/components/ContinueRow";
import { badgesOf, levelOf, pointsOf } from "@/lib/levels";
import { dayKey, getActivity, getAllNotes, getGoal, setGoal, streak, type Activity } from "@/lib/store";

const WEEKS = 12;
const level = (m: number) => (m <= 0 ? "0" : m <= 15 ? "1" : m <= 30 ? "2" : m <= 60 ? "3" : "4");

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

  const perDay = new Map<string, number>();
  for (const a of act) perDay.set(a.day, (perDay.get(a.day) ?? 0) + a.minutes);
  const today = dayKey();
  const todayMin = perDay.get(today) ?? 0;
  const total = act.reduce((s, a) => s + a.minutes, 0);
  const noteList = Object.entries(notes);
  const st = streak(act);
  const lv = levelOf(pointsOf(act, noteList.length));
  const badges = badgesOf({ videos: act.length, hours: total / 60, streak: st, notes: noteList.length, days: perDay.size });

  const week = Array.from({ length: 7 }, (_, i) => {
    const d = new Date();
    d.setDate(d.getDate() - (6 - i));
    const key = dayKey(d);
    return { key, label: d.toLocaleDateString(undefined, { weekday: "short" }), min: perDay.get(key) ?? 0 };
  });
  const max = Math.max(goal, ...week.map((w) => w.min), 1);

  // 12 weeks, one column per week, one row per weekday (Monday first), ending today
  const start = new Date();
  start.setDate(start.getDate() - (WEEKS * 7 - 1));
  const pad = (start.getDay() + 6) % 7;
  const cells: { key: string; l: string; min: number }[] = Array.from({ length: pad }, (_, i) => ({ key: `p${i}`, l: "x", min: 0 }));
  for (let i = 0; i < WEEKS * 7; i++) {
    const d = new Date(start);
    d.setDate(start.getDate() + i);
    const k = dayKey(d);
    const m = perDay.get(k) ?? 0;
    cells.push({ key: k, l: level(m), min: m });
  }
  const cols = Math.ceil(cells.length / 7);
  const recent = [...act].reverse().slice(0, 8);

  return (
    <div className="jr">
      <h1>My progress</h1>

      <ContinueRow limit={4} />

      <div className="jr-level">
        <div className="jr-lv" aria-hidden="true">L{lv.level}</div>
        <div className="jr-lvtxt">
          <b>Level {lv.level}: {lv.name}</b>
          <p>{lv.points - lv.from} of {lv.to - lv.from} points to level {lv.level + 1}</p>
          <div className="jr-track" role="progressbar" aria-valuenow={lv.pct} aria-valuemin={0} aria-valuemax={100}><i style={{ width: `${lv.pct}%` }} /></div>
        </div>
      </div>
      <p className="sub small" style={{ margin: "6px 2px 0" }}>Points: 1 per minute learned, 5 per video, 3 per note. Everything is stored in this browser only.</p>

      <div className="jr-stats">
        <div className="jr-stat"><b>{st}</b><span>day streak</span></div>
        <div className="jr-stat"><b>{todayMin}/{goal}</b><span>minutes today</span></div>
        <div className="jr-stat"><b>{act.length}</b><span>videos watched</span></div>
        <div className="jr-stat"><b>{Math.round((total / 60) * 10) / 10}</b><span>hours learned</span></div>
      </div>

      <div className="jr-goal">
        <label className="sub" htmlFor="goal">Daily goal</label>
        <select id="goal" className="pill" value={goal} onChange={(e) => { const g = Number(e.target.value); setGoal(g); setGoalState(g); }}>
          {[15, 30, 45, 60, 90, 120].map((m) => <option key={m} value={m}>{m} minutes</option>)}
        </select>
        {todayMin >= goal && <span className="sub small">Goal reached today. Nice work.</span>}
      </div>

      <h2>Last 12 weeks</h2>
      <div className="jr-card">
        <div className="jr-grid" style={{ gridTemplateColumns: `repeat(${cols}, 1fr)` }} role="img" aria-label="Learning activity for the last 12 weeks">
          {cells.map((c) => <div key={c.key} className="jr-cell" data-l={c.l} title={c.l === "x" ? undefined : `${c.key}: ${c.min} min`} />)}
        </div>
        <div className="jr-legend"><span>12 weeks ago</span><span>Today</span></div>
      </div>

      <h2>This week</h2>
      <div className="jr-card">
        <div className="jr-week" role="img" aria-label="Minutes learned in each of the last 7 days">
          {week.map((w) => (
            <div className="jr-wcol" key={w.key}>
              <span>{w.min}</span>
              <div style={{ height: `${Math.max(4, (w.min / max) * 90)}px`, opacity: w.key === today ? 1 : 0.6 }} />
              <span>{w.label}</span>
            </div>
          ))}
        </div>
      </div>

      <h2>Badges</h2>
      <div className="jr-badges">
        {badges.map((b) => (
          <div key={b.id} className={`jr-badge${b.earned ? "" : " off"}`}>
            <span className="bi" aria-hidden="true">{b.earned ? "✓" : "·"}</span>
            {b.label}
            <small>{b.earned ? "Earned" : b.hint}</small>
          </div>
        ))}
      </div>

      {recent.length > 0 && (
        <>
          <h2>Recently watched</h2>
          <ul className="plain">
            {recent.map((a, i) => (
              <li key={i}><Link href={`/watch?v=${encodeURIComponent(a.id)}`}>{a.title}</Link> <span className="sub small">· {a.day} · {a.minutes} min</span></li>
            ))}
          </ul>
        </>
      )}

      <h2>My notes ({noteList.length})</h2>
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
