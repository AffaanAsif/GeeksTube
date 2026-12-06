"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { RoadmapView } from "@/components/RoadmapView";
import { generateRoadmap } from "@/lib/api";
import type { Roadmap } from "@/lib/types";

const KEY = "lt_custom_roadmap";
const LEVELS = ["complete beginner", "know the basics", "intermediate"];

export default function NewRoadmapPage() {
  const [goal, setGoal] = useState("");
  const [level, setLevel] = useState(LEVELS[0]);
  const [hours, setHours] = useState(5);
  const [background, setBackground] = useState("");
  const [road, setRoad] = useState<Roadmap | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    try {
      const saved = localStorage.getItem(KEY);
      if (saved) setRoad(JSON.parse(saved));
    } catch { /* storage unavailable */ }
  }, []);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const r = await generateRoadmap({ goal, level, hours_per_week: hours, background });
      try {
        localStorage.setItem(KEY, JSON.stringify(r));
        localStorage.removeItem("lt_road_custom");
      } catch { /* storage unavailable */ }
      setRoad(r);
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="road">
      <p className="sub small"><Link href="/roadmaps">Roadmaps</Link> / Make my own</p>
      <h1 className="road-title">Make a roadmap for you</h1>
      <p className="sub">Tell us your goal. An AI model writes the plan, and GeeksTube fills every step with videos, papers and articles people recommend.</p>
      <form className="genform" onSubmit={submit}>
        <label>What do you want to be able to do?
          <input value={goal} onChange={(e) => setGoal(e.target.value)} placeholder="Build and deploy my own web apps with Rust" required minLength={3} maxLength={200} />
        </label>
        <div className="fieldrow">
          Where are you now?
          <div className="seg" role="radiogroup" aria-label="Level">
            {LEVELS.map((l) => (
              <button key={l} type="button" role="radio" aria-checked={l === level} className={l === level ? "on" : ""} onClick={() => setLevel(l)}>{l}</button>
            ))}
          </div>
        </div>
        <label>Hours per week
          <input type="number" min={1} max={60} value={hours} onChange={(e) => setHours(Number(e.target.value) || 1)} />
        </label>
        <label>Anything we should know? (optional)
          <input value={background} onChange={(e) => setBackground(e.target.value)} placeholder="I already know Python and some JavaScript" maxLength={400} />
        </label>
        <button className="chip on" type="submit" disabled={busy}>{busy ? "Writing your roadmap…" : "Create my roadmap"}</button>
      </form>
      {error && <div className="notice">{error}</div>}
      {road && <div style={{ marginTop: 24 }}><RoadmapView road={road} storageKey="custom" /></div>}
    </div>
  );
}
