"use client";

import { useEffect, useState } from "react";
import FeedGrid, { type FeedMeta } from "@/components/FeedGrid";
import { getFeed } from "@/lib/api";

const MODES = [
  { key: "", label: "Mixed for you" },
  { key: "recent", label: "Newest" },
  { key: "gems", label: "Hidden gems" },
  { key: "longs", label: "Longs (1 hour+)" },
];
const LENGTHS = [
  { key: "", label: "Any length" },
  { key: "short", label: "Under 10 min" },
  { key: "medium", label: "10 to 30 min" },
  { key: "long", label: "30 to 60 min" },
];

export default function HomePage() {
  const [open, setOpen] = useState(false);
  const [mode, setMode] = useState("");
  const [dur, setDur] = useState("");
  const [cat, setCat] = useState("");
  const [cats, setCats] = useState<FeedMeta["categories"]>([]);
  const [meta, setMeta] = useState<FeedMeta | null>(null);
  const [nonce, setNonce] = useState(0);

  useEffect(() => {
    getFeed({ limit: 1 }).then((r) => setCats(r.categories)).catch(() => undefined);
  }, []);

  // New videos arrive by themselves: refresh the grid every 10 minutes, but only if you are at the top
  useEffect(() => {
    const id = setInterval(() => {
      if (document.visibilityState === "visible" && window.scrollY < 300) setNonce((n) => n + 1);
    }, 10 * 60 * 1000);
    return () => clearInterval(id);
  }, []);

  const active = [mode, dur, cat].filter(Boolean).length;
  return (
    <>
      <div className="filters-bar">
        <button className="filter-btn" onClick={() => setOpen((o) => !o)} aria-expanded={open}>
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden="true">
            <path d="M4 7h10M18 7h2M4 17h2M10 17h10" /><circle cx="16" cy="7" r="2" /><circle cx="8" cy="17" r="2" />
          </svg>
          Filters{active ? ` (${active})` : ""}
        </button>
        {meta && <span className="count">{meta.total.toLocaleString()} videos</span>}
        <button className="linklike count" onClick={() => setNonce((n) => n + 1)}>Refresh</button>
      </div>
      {open && (
        <div className="filter-panel">
          <div><h4>Show</h4>
            <div className="chips">{MODES.map((m) => (
              <button key={m.key} className={`chip${m.key === mode ? " on" : ""}`} onClick={() => setMode(m.key)}>{m.label}</button>
            ))}</div></div>
          <div><h4>Length</h4>
            <div className="chips">{LENGTHS.map((m) => (
              <button key={m.key} className={`chip${m.key === dur ? " on" : ""}`} onClick={() => setDur(m.key)}>{m.label}</button>
            ))}</div></div>
          <div><h4>Topic</h4>
            <div className="chips">
              <button className={`chip${cat === "" ? " on" : ""}`} onClick={() => setCat("")}>All topics</button>
              {cats.map((c) => (
                <button key={c.name} className={`chip${cat === c.name ? " on" : ""}`} onClick={() => setCat(c.name)}>{c.name}</button>
              ))}
            </div></div>
        </div>
      )}
      {meta?.note && <div className="notice">{meta.note}</div>}
      {meta?.demo && !meta.note && (
        <div className="notice">Sample data. Remove DEMO_MODE=1 from backend/.env and restart the backend to load real videos.</div>
      )}
      <FeedGrid key={nonce} cat={cat} mode={mode} dur={dur} onMeta={setMeta} emptyHint="Try another filter." />
    </>
  );
}
