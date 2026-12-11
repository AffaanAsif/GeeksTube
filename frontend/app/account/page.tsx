"use client";

import { useEffect, useState, useSyncExternalStore } from "react";
import { SERVER_STATE, cloudEnabled, getCloudState, initSync, sendMagicLink, signInWith, signOut, subscribe, syncNow } from "@/lib/cloud";

export default function AccountPage() {
  const st = useSyncExternalStore(subscribe, getCloudState, () => SERVER_STATE);
  const [email, setEmail] = useState("");
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    initSync();
  }, []);

  async function link(e: React.FormEvent) {
    e.preventDefault();
    if (!email.includes("@")) return setNote("Enter a valid email.");
    setBusy(true);
    const err = await sendMagicLink(email.trim());
    setBusy(false);
    setNote(err || "Check your email. Open the link on this device to finish signing in.");
  }

  if (!cloudEnabled) {
    return (
      <div className="how">
        <h1>Account</h1>
        <p className="sub">Sign-in is not switched on yet. Your progress is saved in this browser.</p>
      </div>
    );
  }

  const statusText = st.status === "syncing" ? "Saving..." : st.status === "synced" ? "Saved to your account" : st.status === "error" ? "Not saved yet" : "";

  return (
    <div className="how acct">
      <h1>Account</h1>
      {st.user ? (
        <>
          <p className="sub">Signed in as <b>{st.user.email}</b></p>
          <p>Your history, liked videos, playlists, notes, goals and roadmap progress are saved to your account and follow you to any device.</p>
          {statusText && <p className="acct-status">{statusText}</p>}
          {st.message && <p className="acct-err">{st.message}</p>}
          <div className="acct-row">
            <button className="acct-btn" onClick={() => syncNow()}>Sync now</button>
            <button className="acct-btn ghost" onClick={() => signOut()}>Sign out</button>
          </div>
        </>
      ) : (
        <>
          <p className="sub">Sign in to keep your progress, notes and playlists on your account instead of only in this browser.</p>
          {st.message && <p className="acct-err">{st.message}</p>}
          <div className="acct-row">
            <button className="acct-btn" onClick={() => signInWith("google")}>Continue with Google</button>
            <button className="acct-btn" onClick={() => signInWith("github")}>Continue with GitHub</button>
          </div>
          <form className="acct-form" onSubmit={link}>
            <label htmlFor="acct-email">Or get a sign-in link by email</label>
            <div className="acct-row">
              <input id="acct-email" type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="you@example.com" autoComplete="email" />
              <button className="acct-btn" disabled={busy}>{busy ? "Sending..." : "Send link"}</button>
            </div>
          </form>
          {note && <p className="acct-status">{note}</p>}
          <p className="acct-small">What you already saved on this device is kept and added to your account when you sign in. See the <a href="/privacy">privacy page</a>.</p>
        </>
      )}
    </div>
  );
}
