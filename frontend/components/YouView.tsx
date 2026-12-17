"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { clock, colorFor } from "@/lib/format";
import { signOut, syncNow, type CloudState } from "@/lib/cloud";
import { getContinue, type Resume } from "@/lib/resume";
import { getAllNotes, getAllTNotes, getHistory, getLiked, getPlaylists, getSaved } from "@/lib/store";
import type { VideoResult } from "@/lib/types";

const href = (id: string, t?: number) => `/watch?v=${encodeURIComponent(id)}${t ? `&s=${Math.floor(t)}` : ""}`;
type Note = { key: string; id: string; title: string; text: string; t?: number };
type Data = { cont: Resume[]; recent: VideoResult[]; notes: Note[]; library: [string, number, string][] };

function load(): Data {
  const history = getHistory();
  const timed: Note[] = Object.entries(getAllTNotes()).flatMap(([id, v]) =>
    v.items.map((n) => ({ key: id + n.id, id, title: v.title, text: n.text, t: n.t })),
  );
  const plain: Note[] = Object.entries(getAllNotes()).map(([id, v]) => ({ key: id, id, title: v.title, text: v.text }));
  return {
    cont: getContinue(4),
    recent: history.slice(0, 4).map((h) => h.video),
    notes: [...timed, ...plain],
    library: [
      ["History", history.length, "/history"],
      ["Watch later", getSaved().length, "/watch-later"],
      ["Liked", getLiked().length, "/liked"],
      ["Playlists", getPlaylists().length, "/playlists"],
    ],
  };
}

function Shot({ v, t, dur }: { v: VideoResult; t?: number; dur?: number }) {
  const [broken, setBroken] = useState(!v.thumbnail);
  const length = dur || v.duration;
  return (
    <span className="you-shot" style={broken ? { background: colorFor(v.video_id) } : undefined}>
      {!broken && (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={v.thumbnail} alt="" onError={() => setBroken(true)} />
      )}
      {length > 0 && <span className="you-len">{clock(length)}</span>}
      {t && length > 0 ? <span className="you-bar"><i style={{ width: `${Math.min(100, (t / length) * 100)}%` }} /></span> : null}
    </span>
  );
}

export default function YouView({ st }: { st: CloudState }) {
  const [data, setData] = useState<Data | null>(null);
  const [manage, setManage] = useState(false);
  useEffect(() => setData(load()), [st.lastSynced]);

  const email = st.user?.email || "";
  const handle = email.split("@")[0];
  const word = handle.replace(/[^a-z].*$/i, "") || handle || "You";
  const name = word.charAt(0).toUpperCase() + word.slice(1);
  const status = st.status === "syncing" ? "Saving..." : st.status === "error" ? "Not saved yet" : "Saved to your account";

  // Unfinished videos first. With none, show what was watched last.
  const list = data?.cont.length
    ? data.cont.map((r) => ({ v: r.video, t: r.t, dur: r.dur }))
    : (data?.recent ?? []).map((v) => ({ v, t: 0, dur: v.duration }));
  const [first, ...rest] = list;

  return (
    <div className="you">
      <header className="you-head">
        <span className="you-avatar" aria-hidden="true">{name.charAt(0)}</span>
        <div className="you-who">
          <h1>{name}</h1>
          <p>{email}</p>
        </div>
        <button className="you-manage" onClick={() => setManage((m) => !m)} aria-expanded={manage}>Manage account</button>
      </header>
      {manage && (
        <div className="you-panel">
          <p role="status">{status}</p>
          <button className="acct-btn primary" onClick={() => syncNow()} disabled={st.status === "syncing"}>Sync now</button>
          <button className="acct-btn" onClick={() => signOut()}>Sign out</button>
          <p className="you-dim">Signing out removes your data from this device. It stays safe on your account.</p>
        </div>
      )}
      {st.message && <p className="acct-err" role="alert">{st.message}</p>}

      {data && (
        <>
          <section>
            <div className="you-title">
              <h2>{data.cont.length ? "Continue watching" : "Recently watched"}</h2>
              <Link href="/history">See history</Link>
            </div>
            {!first && <p className="you-dim">Nothing watched yet. <Link className="you-link" href="/courses">Browse courses</Link></p>}
            {first && (
              <div className="you-watch">
                <Link className="you-big" href={href(first.v.video_id)}>
                  <Shot v={first.v} t={first.t} dur={first.dur} />
                  <span className="you-bigmeta">
                    <span><b>{first.v.title}</b><small>{first.v.channel}</small></span>
                    <span className="you-resume">{first.t ? `Resume at ${clock(first.t)}` : "Watch again"}</span>
                  </span>
                </Link>
                {rest.length > 0 && (
                  <div className="you-side">
                    {rest.map(({ v, t, dur }) => (
                      <Link className="you-row" key={v.video_id} href={href(v.video_id)}>
                        <Shot v={v} t={t} dur={dur} />
                        <span>
                          <b>{v.title}</b>
                          <small>{v.channel}</small>
                          {t && dur > t ? <small>{Math.max(1, Math.round((dur - t) / 60))} min left</small> : null}
                        </span>
                      </Link>
                    ))}
                  </div>
                )}
              </div>
            )}
          </section>

          <div className="you-cols">
            <section className="you-notes">
              <div className="you-title"><h2>Your notes</h2></div>
              {data.notes.length === 0 && <p className="you-dim">Notes you write while watching show up here.</p>}
              {data.notes.slice(0, 5).map((n) => (
                <Link className="you-note" key={n.key} href={href(n.id, n.t)}>
                  <em>{n.t === undefined ? "Note" : clock(n.t)}</em>
                  <span><span>{n.text}</span><small>{n.title}</small></span>
                </Link>
              ))}
            </section>
            <section className="you-lib">
              <div className="you-title"><h2>Library</h2></div>
              {data.library.map(([label, n, to]) => (
                <Link key={label} href={to}><span>{label}</span><span className="you-dim">{n || "Empty"}</span></Link>
              ))}
            </section>
          </div>
        </>
      )}
    </div>
  );
}
