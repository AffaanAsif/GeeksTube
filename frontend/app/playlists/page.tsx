"use client";

import { useEffect, useState } from "react";
import VideoCard from "@/components/VideoCard";
import {
  createPlaylist, deletePlaylist, getPlaylists, removeFromPlaylist, type Playlist,
} from "@/lib/store";

export default function PlaylistsPage() {
  const [lists, setLists] = useState<Playlist[]>([]);
  const [name, setName] = useState("");
  const [err, setErr] = useState("");
  useEffect(() => setLists(getPlaylists()), []);

  function add(e: React.FormEvent) {
    e.preventDefault();
    if (!name.trim()) {
      setErr("Enter a playlist name first.");
      return;
    }
    setLists(createPlaylist(name));
    setName("");
  }

  return (
    <>
      <div className="section-head"><h2>Playlists</h2><span>Stored in this browser only</span></div>
      <form onSubmit={add} style={{ display: "flex", gap: 8, margin: "0 0 8px", maxWidth: 460 }}>
        <label htmlFor="pl" className="sr-only">Playlist name</label>
        <input
          id="pl" value={name} placeholder="New playlist name" maxLength={60}
          onChange={(e) => { setName(e.target.value); setErr(""); }}
          style={{ flex: 1, height: 36, padding: "0 12px", background: "#121212", border: "1px solid var(--line)", borderRadius: 18 }}
        />
        <button className="pill" type="submit">Create</button>
      </form>
      {err && <p className="error" style={{ margin: "0 0 12px" }}>{err}</p>}
      {lists.length === 0 && (
        <div className="empty"><h2>No playlists yet</h2><p>Create one here, then add videos from any watch page.</p></div>
      )}
      {lists.map((p) => (
        <section key={p.id}>
          <div className="section-head">
            <h2>{p.name}</h2><span>{p.videos.length} videos</span>
            <button className="pill" style={{ marginLeft: "auto" }} onClick={() => setLists(deletePlaylist(p.id))}>Delete</button>
          </div>
          {p.videos.length === 0 && <p className="sub">Empty. Add videos from a watch page.</p>}
          <div className="grid">
            {p.videos.map((v) => (
              <div key={v.video_id}>
                <VideoCard v={v} q="" />
                <button className="pill" style={{ marginTop: 8 }} onClick={() => setLists(removeFromPlaylist(p.id, v.video_id))}>
                  Remove
                </button>
              </div>
            ))}
          </div>
        </section>
      ))}
    </>
  );
}
