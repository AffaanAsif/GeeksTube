"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import dynamic from "next/dynamic";
import { CheckIcon, ClockIcon, HeartIcon, NotesIcon, ReplayIcon, TerminalIcon } from "@/components/Icons";
import { Avatar, Thumb, watchHref } from "@/components/VideoCard";
import { getFeed, getVideo, search, sendFeedback } from "@/lib/api";
import { clock, plural, range, SOURCE_LABEL } from "@/lib/format";
import {
  addHistory, addToPlaylist, getHistory, getLiked, getNote, getPlaylists, getSaved, getSettings, isLiked, isSaved,
  logActivity, setNote, toggleLiked, toggleSaved, type Playlist,
} from "@/lib/store";
import { topicOf } from "@/lib/termtopic";
import type { VideoResult } from "@/lib/types";

const TermDock = dynamic(() => import("@/components/TermDock"), { ssr: false });

function youtubeSrc(id: string, start: number, end: number, autoplay: boolean) {
  return (
    `https://www.youtube-nocookie.com/embed/${encodeURIComponent(id)}?start=${start}` +
    (end > start ? `&end=${end}` : "") +
    `&autoplay=${autoplay ? 1 : 0}&rel=0&modestbranding=1`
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
  const [replay, setReplay] = useState(0);
  const [termOpen, setTermOpen] = useState(false);
  const [notesOpen, setNotesOpen] = useState(false);
  const [note, setNoteText] = useState("");
  const [noteSaved, setNoteSaved] = useState(false);

  // Find this video: first in the search for the same problem, then in local history/saved
  useEffect(() => {
    let cancelled = false;
    const local = [...getHistory().map((h) => h.video), ...getSaved(), ...getLiked()];
    setPool(local);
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
  }, [id]);
  useEffect(() => {
    if (video) {
      addHistory(video, q);
      logActivity(video);
    }
  }, [video, q]);

  const start = s || video?.segment.start || 0;
  const end = eRaw || video?.segment.end || 0;
  const isDemo = id.startsWith("demo-");
  const topic = video && !isDemo ? topicOf(video.title) : null;
  const external = video?.platform === "peertube" || video?.platform === "archive";
  const src = external ? externalSrc(video?.embed_url, start, autoplay) : youtubeSrc(id, start, end, autoplay);

  function answer(solved: boolean) {
    setAnswered(solved);
    sendFeedback(id, q, solved).catch(() => undefined);
  }

  if (!id) {
    return <div className="empty"><h2>No video selected</h2><Link href="/" className="evidence">Go home</Link></div>;
  }

  return (
    <div className="watch">
      <div>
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
              key={`${id}-${start}-${end}-${replay}`}
              src={src}
              title={video?.title ?? "Video player"}
              allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
              allowFullScreen
            />
          )}
        </div>

        <h1>{video?.title ?? "Loading video details..."}</h1>
        {video && (
          <div className="channel" style={{ display: "flex", alignItems: "center", gap: 12 }}>
            <Avatar name={video.channel} id={video.video_id} />
            <div>
              <b style={{ fontWeight: 500 }}>{video.channel}</b>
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

        <div className="actions">
          {topic && (
            <button className={`pill icon${termOpen ? " on" : ""}`} onClick={() => setTermOpen((o) => !o)} aria-label={topic.kind === "terminal" ? "Open the practice terminal" : "Practice this in a real lab"} aria-pressed={termOpen} title={topic.kind === "terminal" ? "Practice terminal" : "Practice lab"}>
              <TerminalIcon />
            </button>
          )}
          {video && !isDemo && (
            <button className={`pill icon${notesOpen ? " on" : ""}`} onClick={() => setNotesOpen((o) => !o)} aria-label="Your notes" aria-pressed={notesOpen} title="Your notes">
              <NotesIcon />{note.trim() && <span className="dot" aria-hidden="true" />}
            </button>
          )}
          <button className="pill" onClick={() => setReplay((n) => n + 1)}>
            <ReplayIcon className="" /> Replay segment
          </button>
          <button
            className={`pill${liked ? " on" : ""}`}
            onClick={() => video && setLiked(toggleLiked(video))}
            disabled={!video}
          >
            <HeartIcon /> {liked ? "Liked" : "Like"}
          </button>
          <button
            className={`pill${saved ? " on" : ""}`}
            onClick={() => video && setSaved(toggleSaved(video))}
            disabled={!video}
          >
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
              {external ? `Open on ${video?.platform === "archive" ? "Internet Archive" : "the original site"}` : "Open full video on YouTube"}
            </a>
          )}
        </div>

        {topic && termOpen && <TermDock videoId={id} topic={topic} onClose={() => setTermOpen(false)} />}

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
            <h2 style={{ fontSize: 18, fontWeight: 600, margin: "8px 0" }}>Your notes</h2>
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

        {video && video.evidence.length > 0 && (
          <section>
            <h2 style={{ fontSize: 18, fontWeight: 600, margin: "8px 0" }}>
              Why this was picked: {plural(video.threads, "thread")}
            </h2>
            {video.evidence.map((ev, i) => (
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

      <aside aria-label="Up next">
        {related.length > 0 && <h2 style={{ fontSize: 16, fontWeight: 600, margin: "0 0 12px" }}>{q ? "Up next for this problem" : "Up next"}</h2>}
        {related.map((v) => (
          <div className="up" key={v.video_id}>
            <Thumb v={v} q={q} />
            <div>
              <h3><Link href={watchHref(v, q)}>{v.title}</Link></h3>
              <p className="sub small">{v.channel}</p>
              <p className="sub small">
                {v.threads > 0 ? `${plural(v.threads, "thread")} · ${v.worked} say it worked` : "Top pick from our catalog"}
              </p>
            </div>
          </div>
        ))}
      </aside>
    </div>
  );
}
