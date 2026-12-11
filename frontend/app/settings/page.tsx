"use client";

import { useEffect, useState } from "react";
import { clearData, getSettings, setSettings, type Settings } from "@/lib/store";

const API = (process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000").replace(/\/$/, "");

export default function SettingsPage() {
  const [s, setS] = useState<Settings>({ autoplay: true });
  const [msg, setMsg] = useState("");
  const [health, setHealth] = useState<string>("Checking...");

  useEffect(() => {
    setS(getSettings());
    fetch(`${API}/api/health`)
      .then((r) => r.json())
      .then((h) => {
        const on = Object.entries(h.sources as Record<string, boolean>).filter(([, v]) => v).map(([k]) => k);
        setHealth(`${h.demo ? "Demo mode. " : "Live mode. "}Sources on: ${on.join(", ") || "none"}.`);
      })
      .catch(() => setHealth("Can't reach the server."));
  }, []);

  function toggle() {
    const next = { ...s, autoplay: !s.autoplay };
    setS(next);
    setSettings(next);
  }
  function clear(keys: string[], label: string) {
    clearData(keys);
    setMsg(`${label} cleared.`);
  }

  return (
    <div className="how">
      <h1>Settings</h1>
      <p className="sub">Everything here is stored in this browser. Sign in from the top bar to keep it on your account too.</p>

      <h2 style={{ fontSize: 18, margin: "24px 0 8px" }}>Playback</h2>
      <label style={{ display: "flex", alignItems: "center", gap: 10 }}>
        <input type="checkbox" checked={s.autoplay} onChange={toggle} />
        Start videos automatically
      </label>

      <h2 style={{ fontSize: 18, margin: "24px 0 8px" }}>Your data</h2>
      <div className="actions">
        <button className="pill" onClick={() => clear(["gf_history", "gf_queries"], "History")}>Clear history</button>
        <button className="pill" onClick={() => clear(["gf_liked"], "Liked videos")}>Clear liked</button>
        <button className="pill" onClick={() => clear(["gf_saved"], "Watch later")}>Clear watch later</button>
        <button className="pill" onClick={() => clear(["gf_playlists"], "Playlists")}>Clear playlists</button>
      </div>
      {msg && <p className="sub" role="status">{msg}</p>}

      <h2 style={{ fontSize: 18, margin: "24px 0 8px" }}>Server</h2>
      <p className="sub">{health}</p>
    </div>
  );
}
