"use client";

import Link from "next/link";
import PhoneNote from "@/components/PhoneNote";
import { usePhone } from "@/lib/usePhone";
import { useSearchParams } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";
import dynamic from "next/dynamic";
import AiExplainer from "@/components/AiExplainer";
import { CheckIcon, ClockIcon, HeartIcon, NotesIcon, TerminalIcon } from "@/components/Icons";
import { Avatar, Thumb, watchHref } from "@/components/VideoCard";
import { getFeed, getVideo, search, sendFeedback } from "@/lib/api";
import { ago, clock, compact, parseClock, plural, range, SOURCE_LABEL } from "@/lib/format";
import {
  addHistory, addToPlaylist, getHistory, getLiked, getNote, getPlaylists, getSaved, getSettings, isLiked, isSaved,
  getTNotes, logActivity, setNote, setTNotes, toggleLiked, toggleSaved, type Playlist, type TNote,
} from "@/lib/store";
import { topicOf } from "@/lib/termtopic";
import { getResume, saveResume } from "@/lib/resume";
import { quickVideo, recallVideo } from "@/lib/vcache";
import type { VideoResult } from "@/lib/types";

const TermDock = dynamic(() => import("@/components/TermDock"), { ssr: false });

function youtubeSrc(id: string, start: number, end: number, autoplay: boolean) {
  return (
    `https://www.youtube-nocookie.com/embed/${encodeURIComponent(id)}?start=${start}` +
    (end > start ? `&end=${end}` : "") +
    `&autoplay=${autoplay ? 1 : 0}&rel=0&modestbranding=1&enablejsapi=1`
  );
}

/** PeerTube and Internet Archive players. The address comes from our API, which validates it, and is re-checked here. */
function externalSrc(embed: string | null | undefined, start: number, autoplay: boolean): string | null {
  if (!embed) return null;
  let u: URL;
  try {
    u = new URL(embed);
  } catch {
    return null;
  }
  if (u.protocol !== "https:") return null;
  u.search = "";
  if (u.hostname === "archive.org") {
    if (start > 0) u.searchParams.set("start", String(start));
  } else {
    if (start > 0) u.searchParams.set("start", `${start}s`);
    u.searchParams.set("autoplay", autoplay ? "1" : "0");
  }
  return u.toString();
}

export default function WatchPage() {
  const sp = useSearchParams();
  const id = sp.get("v") ?? "";
  const q = sp.get("q") ?? "";
  const s = Number(sp.get("s") ?? 0) || 0;
  const eRaw = Number(sp.get("e") ?? 0) || 0;

  const [pool, setPool] = useState<VideoResult[]>([]);
  const [saved, setSaved] = useState(false);
  const [liked, setLiked] = useState(false);
  const [lists, setLists] = useState<Playlist[]>([]);
  const [plMsg, setPlMsg] = useState("");
  const [autoplay, setAutoplay] = useState(true);
  const [answered, setAnswered] = useState<null | boolean>(null);
  const [note, setNoteText] = useState("");
  const [noteSaved, setNoteSaved] = useState(false);
  const [termOpen, setTermOpen] = useState(false);
  const [floating, setFloating] = useState(false);
  const [notesOpen, setNotesOpen] = useState(false);
  const [tnotes, setTn] = useState<TNote[]>([]);
  const [tText, setTText] = useState("");
  const [tTime, setTTime] = useState("");
  const [tErr, setTErr] = useState("");
  const [jump, setJump] = useState<number | null>(null);
  const curTime = useRef<number | null>(null);
  const vidRef = useRef<VideoResult | null>(null);
  const lastSave = useRef(0);
  const frame = useRef<HTMLIFrameElement>(null);

  // Find this video: first in the search for the same problem, then in local history/saved
  useEffect(() => {
    let cancelled = false;
    const hit = recallVideo(id);
    const local = [...(hit ? [hit] : []), ...getHistory().map((h) => h.video), ...getSaved(), ...getLiked()];
    setPool(local);
    if (!local.some((v) => v.video_id === id)) {
      quickVideo(id).then((v) => { if (v && !cancelled) { local.push(v); setPool((p) => [...p, v]); } });
    }
    // Videos from the Hacker News feed are looked up in the feed; problem searches in the search results
    let fromSearch: VideoResult[] = [];
    let fromFeed: VideoResult[] = [];
    const merge = () => !cancelled && setPool([...fromSearch, ...fromFeed, ...local]);
    if (q.trim().length >= 2) {
      search(q).then((d) => { fromSearch = d.results; merge(); }).catch(() => undefined);
    }
    getFeed({ limit: 150 }).then((d) => { fromFeed = d.videos; merge(); }).catch(() => undefined);
    // Course lectures and other catalog videos are looked up by id
    let one: VideoResult[] = [];
    if (id) getVideo(id).then((v) => { one = [v]; if (!cancelled) setPool((p) => [...one, ...p]); }).catch(() => undefined);
    return () => {
      cancelled = true;
    };
  }, [q, id]);

  const video = useMemo(() => pool.find((v) => v.video_id === id) ?? null, [pool, id]);
  const related = useMemo(() => pool.filter((v) => v.video_id !== id).slice(0, 8), [pool, id]);

  useEffect(() => {
    setSaved(isSaved(id));
    setLiked(isLiked(id));
    setLists(getPlaylists());
    setPlMsg("");
    setAutoplay(getSettings().autoplay);
    setAnswered(null);
    setNoteText(getNote(id));
    setNoteSaved(false);
    setTn(getTNotes(id));
    setTText(""); setTTime(""); setJump(null); curTime.current = null;
  }, [id]);
  useEffect(() => {
    // Ask the YouTube player for its time, so a note can be pinned to the moment you are watching.
    function onMsg(e: MessageEvent) {
      if (e.source !== frame.current?.contentWindow || typeof e.data !== "string") return;
      try {
        const d = JSON.parse(e.data) as { event?: string; info?: { currentTime?: number } };
        if (typeof d.info?.currentTime === "number") {
          curTime.current = d.info.currentTime;
          const now = Date.now();
          if (vidRef.current && now - lastSave.current > 5000) { lastSave.current = now; saveResume(vidRef.current, d.info.currentTime); }
        }
      } catch { /* not for us */ }
    }
    window.addEventListener("message", onMsg);
    return () => window.removeEventListener("message", onMsg);
  }, []);
  function listen() {
    frame.current?.contentWindow?.postMessage(JSON.stringify({ event: "listening", id: 1, channel: "widget" }), "*");
  }
  function grabTime() {
    if (tTime.trim() === "" && curTime.current !== null) setTTime(clock(curTime.current));
  }
  function addTNote() {
    const text = tText.trim();
    if (!text || !video) return;
    const t = tTime.trim() ? parseClock(tTime) : curTime.current;
    if (t === null) { setTErr("Type the time like 1:30."); return; }
    setTErr("");
    const next = [...tnotes, { id: String(Date.now()), t: Math.floor(t), text }].sort((a, b) => a.t - b.t);
    setTn(next); setTNotes(id, video.title, next); setTText(""); setTTime("");
  }
  function delTNote(nid: string) {
    if (!video) return;
    const next = tnotes.filter((n) => n.id !== nid);
    setTn(next); setTNotes(id, video.title, next);
  }
  function seek(t: number) {
    if (!external && curTime.current !== null && frame.current?.contentWindow) {
      const w = frame.current.contentWindow;
      w.postMessage(JSON.stringify({ event: "command", func: "seekTo", args: [t, true] }), "*");
      w.postMessage(JSON.stringify({ event: "command", func: "playVideo", args: [] }), "*");
    } else setJump(t);
    window.scrollTo({ top: 0, behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
  }
  useEffect(() => {
    if (video) {
      addHistory(video, q);
      vidRef.current = video;
      logActivity(video);
    }
  }, [video, q]);

  const start = s || video?.segment?.start || 0;
  const end = eRaw || video?.segment?.end || 0;
  const isDemo = id.startsWith("demo-");
  const topic = video && !isDemo ? topicOf(video.title) : null;
  const topicKind = topic?.kind;
  const phone = usePhone();
  useEffect(() => {
    // Open the terminal by default on wide screens for topics we can run; remember the person's choice.
    try {
      const pref = localStorage.getItem("gt:term:open");
      setTermOpen(topicKind === "terminal" && pref !== "0" && window.innerWidth >= 1100);
    } catch { /* ignore */ }
  }, [topicKind, id]);
  const toggleTerm = (on: boolean) => {
    setTermOpen(on);
    try { localStorage.setItem("gt:term:open", on ? "1" : "0"); } catch { /* ignore */ }
  };
  const external = video?.platform === "peertube" || video?.platform === "archive";
  const resumeAt = useMemo(() => (id ? (getResume(id)?.t ?? 0) : 0), [id]);
  const from = jump ?? (start || resumeAt);
  const src = external ? externalSrc(video?.embed_url, from, jump !== null || autoplay) : youtubeSrc(id, from, jump !== null ? 0 : end, jump !== null || autoplay);

  function answer(solved: boolean) {
    setAnswered(solved);
    sendFeedback(id, q, solved).catch(() => undefined);
  }

  if (!id) {
    return <div className="empty"><h2>No video selected</h2><Link href="/" className="evidence">Go home</Link></div>;
  }

  return (
    <div className={`watch${topic && termOpen && !floating && !phone ? " split" : ""}`}>
      <div className={`stage${topic && termOpen && !floating && !phone ? " with-term" : ""}`}>
      <div className="col">
          <div className="player">
            {isDemo ? (
              <div className="demo-player">
                <b style={{ color: "#f1f1f1", fontSize: 18 }}>Demo video</b>
                <span>Segment {range(start, end)}. Remove DEMO_MODE=1 from backend/.env to play real videos here.</span>
              </div>
            ) : !src ? (
              <div className="demo-player"><span>Loading the player...</span></div>
            ) : (
              <iframe
                key={`${id}-${start}-${end}-${jump}`}
                ref={frame}
                onLoad={listen}
                src={src}
                title={video?.title ?? "Video player"}
                allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                allowFullScreen
              />
            )}
          </div>
        <div className="titlebar">
          <h1>{video?.title ?? "Loading video details..."}</h1>
          <div className="tools">
            {topic && (
              <button className={`pill icon${termOpen ? " on" : ""}`} onClick={() => toggleTerm(!termOpen)} aria-label={topic.kind === "terminal" ? "Practice terminal" : "Practice in a real lab"} aria-pressed={termOpen} title={topic.kind === "terminal" ? "Practice terminal" : "Practice in a real lab"}>
                <TerminalIcon />
              </button>
            )}
            {video && !isDemo && (
              <button className={`pill icon${notesOpen ? " on" : ""}`} onClick={() => setNotesOpen((o) => !o)} aria-label="Your notes" aria-pressed={notesOpen} title="Your notes">
                <NotesIcon />{note.trim() && <span className="dot" aria-hidden="true" />}
              </button>
            )}
            <button className={`pill icon${liked ? " on" : ""}`} onClick={() => video && setLiked(toggleLiked(video))} disabled={!video} aria-label={liked ? "Liked" : "Like"} aria-pressed={liked} title={liked ? "Liked" : "Like"}>
              <HeartIcon />
            </button>
            <details className="more">
              <summary className="pill icon" aria-label="More" title="More">⋯</summary>
              <div className="more-menu">
                <button className={`pill${saved ? " on" : ""}`} onClick={() => video && setSaved(toggleSaved(video))} disabled={!video}>
                  <ClockIcon /> {saved ? "In watch later" : "Watch later"}
                </button>
                <label className="sr-only" htmlFor="addpl">Add to playlist</label>
                <select
                  id="addpl"
                  className="pill"
                  value=""
                  disabled={!video || lists.length === 0}
                  onChange={(e) => {
                    if (!video || !e.target.value) return;
                    setLists(addToPlaylist(e.target.value, video));
                    setPlMsg("Added to playlist.");
                  }}
                >
                  <option value="">{lists.length === 0 ? "No playlists yet" : "Add to playlist"}</option>
                  {lists.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
                </select>
                {plMsg && <span className="sub" role="status">{plMsg}</span>}
                {!isDemo && (
                  <a
                    className="pill"
                    href={external ? (video?.url ?? "#") : `https://www.youtube.com/watch?v=${id}&t=${start}s`}
                    target="_blank"
                    rel="noreferrer"
                  >
                    {external ? `Open on ${video?.platform === "archive" ? "Internet Archive" : "the original site"}` : "Open on YouTube"}
                  </a>
                )}
              </div>
            </details>
          </div>
        </div>
        {phone && topic && termOpen && <PhoneNote what="The terminal" />}
        {video && (
          <div className="channel" style={{ display: "flex", alignItems: "center", gap: 12 }}>
            <Avatar name={video.channel} id={video.video_id} />
            <div>
              <b style={{ fontWeight: 500 }}>{video.channel}</b>
              {!external && <p className="sub small">Original video by {video.channel}, owned by its creator. <a href={`https://www.youtube.com/watch?v=${id}`} target="_blank" rel="noopener noreferrer">Watch on YouTube</a></p>}
              <p className="sub small">
                {end > start
                  ? `Playing the part from ${clock(start)} to ${clock(end)}${video.duration ? ` of ${clock(video.duration)}` : ""}`
                  : start > 0
                    ? `Starting at ${clock(start)}`
                    : "Playing the full video"}
              </p>
            </div>
          </div>
        )}

        {video && (
          <section className="about" aria-label="About this video">
            <div className="about-meta">
              {video.level && <span>{video.level}</span>}
              {video.duration > 0 && <span>{clock(video.duration)}</span>}
              {video.views ? <span>{compact(video.views)} views</span> : null}
              {video.published && <span>{ago(video.published)}</span>}
              {video.threads > 0 && <span>{plural(video.threads, "thread")}</span>}
            </div>
            {(video.outcomes?.length ?? 0) > 0 && (
              <>
                <h2>What you will learn</h2>
                <ul>{(video.outcomes ?? []).slice(0, 6).map((o, i) => <li key={i}>{o}</li>)}</ul>
              </>
            )}
            {video.bridge && <p>{video.bridge}</p>}
          </section>
        )}


        {video && !isDemo && !external && <AiExplainer key={id} videoId={id} onSeek={seek} />}

        {q.trim().length >= 2 && (
        <div className="pill-row" style={{ display: "flex", alignItems: "center", gap: 8, margin: "0 0 16px" }}>
          <span className="sub">Did this solve your problem?</span>
          <button className={`pill${answered === true ? " on" : ""}`} onClick={() => answer(true)}>
            <CheckIcon /> Yes
          </button>
          <button className={`pill${answered === false ? " on" : ""}`} onClick={() => answer(false)}>
            Not yet
          </button>
          {answered === true && <span className="sub">Thanks. This helps rank it for similar problems.</span>}
          {answered === false && related[0] && (
            <Link className="evidence" href={watchHref(related[0], q)}>Try the next best match</Link>
          )}
        </div>
        )}

        {video && !isDemo && notesOpen && (
          <section className="notes">
            <h2 style={{ fontSize: 18, fontWeight: 600, margin: "8px 0" }}>Notes at a moment in the video</h2>
            <div className="tn-add">
              <input className="tn-time" aria-label="Time in the video" placeholder="0:00" value={tTime} onChange={(e) => setTTime(e.target.value)} inputMode="numeric" />
              <input className="tn-text" aria-label="Note for this moment" placeholder="What is happening here? Press Enter to save." value={tText}
                onFocus={grabTime} onChange={(e) => setTText(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter") addTNote(); }} />
              <button className="pill" onClick={addTNote}>Add</button>
            </div>
            {tErr && <p className="error" role="alert">{tErr}</p>}
            {tnotes.length === 0 && <p className="sub small">Click the note box while watching and the time fills in by itself{external ? " (this player cannot share its time, so type it)" : ""}.</p>}
            <ul className="tn-list">
              {tnotes.map((n) => (
                <li key={n.id}>
                  <button className="tn-go" onClick={() => seek(n.t)} title="Jump to this moment">{clock(n.t)}</button>
                  <span>{n.text}</span>
                  <button className="tn-del" onClick={() => delTNote(n.id)} aria-label="Delete this note">✕</button>
                </li>
              ))}
            </ul>
            <h2 style={{ fontSize: 18, fontWeight: 600, margin: "16px 0 8px" }}>Your notes</h2>
            <textarea
              aria-label="Your notes for this video"
              placeholder="Write what you learned in your own words. Notes stay in this browser."
              value={note}
              onChange={(e) => { setNoteText(e.target.value); setNoteSaved(false); }}
              rows={4}
            />
            <button className="pill" onClick={() => { setNote(id, video.title, note); setNoteSaved(true); }}>
              Save note
            </button>
            {noteSaved && <span className="sub" role="status"> Saved.</span>}
          </section>
        )}

        {video && (video.evidence?.length ?? 0) > 0 && (
          <section>
            <h2 style={{ fontSize: 18, fontWeight: 600, margin: "8px 0" }}>
              Why this was picked: {plural(video.threads, "thread")}
            </h2>
            {(video.evidence ?? []).map((ev, i) => (
              <div className="ev" key={i}>
                <div className="ev-top">
                  <span className="ev-src">{SOURCE_LABEL[ev.source] ?? ev.source}</span>
                  <span>{ev.community}</span>
                  <span style={{ marginLeft: "auto" }}>{ev.votes} votes</span>
                </div>
                {ev.snippet && <p style={{ margin: "0 0 4px" }}>{ev.snippet}</p>}
                <a href={ev.url} target="_blank" rel="noreferrer">Open the original thread</a>
              </div>
            ))}
          </section>
        )}
      </div>
      {topic && termOpen && !phone && (
        <div className="termcol">
          <TermDock videoId={id} topic={topic} onClose={() => toggleTerm(false)} onFloat={setFloating} />
        </div>
      )}
      </div>

      <aside aria-label="Up next">
        {related.length > 0 && <h2 style={{ fontSize: 16, fontWeight: 600, margin: "0 0 12px" }}>{q ? "Up next for this problem" : "Up next"}</h2>}
        {related.map((v) => (
          <div className="up" key={v.video_id}>
            <Thumb v={v} q={q} />
            <div>
              <h3><Link href={watchHref(v, q)}>{v.title}</Link></h3>
              <p className="sub small">{v.channel}</p>
              <p className="sub small">
                {v.threads > 0 ? plural(v.threads, "thread") : "Top pick from our catalog"}
              </p>
            </div>
          </div>
        ))}
      </aside>
    </div>
  );
}
