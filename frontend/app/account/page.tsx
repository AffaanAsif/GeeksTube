"use client";

import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import Link from "next/link";
import {
  SERVER_STATE, cloudEnabled, getCloudState, getProviders, initSync, passwordSignIn, sendMagicLink, sendPasswordReset, signInWith, subscribe,
  type Providers,
} from "@/lib/cloud";
import GoogleButton from "@/components/GoogleButton";
import YouView from "@/components/YouView";
import "./account.css";

function GoogleLogo() {
  return (
    <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true">
      <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" />
      <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" />
      <path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z" />
      <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z" />
    </svg>
  );
}
function GithubLogo() {
  return (
    <svg viewBox="0 0 16 16" width="20" height="20" fill="currentColor" aria-hidden="true">
      <path d="M8 0C3.58 0 0 3.58 0 8c0 3.54 2.29 6.53 5.47 7.59.4.07.55-.17.55-.38 0-.19-.01-.82-.01-1.49-2.01.37-2.53-.49-2.69-.94-.09-.23-.48-.94-.82-1.13-.28-.15-.68-.52-.01-.53.63-.01 1.08.58 1.23.82.72 1.21 1.87.87 2.33.66.07-.52.28-.87.51-1.07-1.78-.2-3.64-.89-3.64-3.95 0-.87.31-1.59.82-2.15-.08-.2-.36-1.02.08-2.12 0 0 .67-.21 2.2.82.64-.18 1.32-.27 2-.27.68 0 1.36.09 2 .27 1.53-1.04 2.2-.82 2.2-.82.44 1.1.16 1.92.08 2.12.51.56.82 1.27.82 2.15 0 3.07-1.87 3.75-3.65 3.95.29.25.54.73.54 1.48 0 1.07-.01 1.93-.01 2.2 0 .21.15.46.55.38A8.013 8.013 0 0016 8c0-4.42-3.58-8-8-8z" />
    </svg>
  );
}
function Mark() {
  return (
    <span className="acct-mark" aria-hidden="true">
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round">
        <polyline points="6,5 14,12 6,19" />
        <line x1="15" y1="19.5" x2="21" y2="19.5" />
      </svg>
    </span>
  );
}

// An example of what an account keeps, shown next to the sign-up form.
function SignupPreview() {
  return (
    <aside className="auth-aside" aria-label="What an account keeps for you">
      <h2>Never lose your place in a course again.</h2>
      <div className="auth-item">
        <span style={{ background: "#2a2a2a" }} aria-hidden="true">python<i style={{ width: "42%" }} /></span>
        <div>Learn Python - Full Course<small>Resume where you stopped</small></div>
      </div>
      <div className="auth-item">
        <span style={{ background: "#3a3a3a" }} aria-hidden="true">flask<i style={{ width: "25%" }} /></span>
        <div>Python Flask Tutorial, Part 1<small>13 min left</small></div>
      </div>
      <div className="auth-note"><em>12:40</em>Lists can change, tuples cannot.<small>Your notes, saved at the exact moment</small></div>
    </aside>
  );
}

export default function AccountPage() {
  const st = useSyncExternalStore(subscribe, getCloudState, () => SERVER_STATE);
  const [providers, setProviders] = useState<Providers | null>(null);
  const [email, setEmail] = useState("");
  const [mode, setMode] = useState<"login" | "signup">("login");
  const [pw, setPw] = useState("");
  const [showPw, setShowPw] = useState(false);
  const [info, setInfo] = useState("");
  const [linkMode, setLinkMode] = useState(false);
  const [sentTo, setSentTo] = useState("");
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);
  const [cooldown, setCooldown] = useState(0);
  const emailRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    initSync();
    getProviders().then(setProviders);
  }, []);

  useEffect(() => {
    if (cooldown <= 0) return;
    const t = setTimeout(() => setCooldown((c) => c - 1), 1000);
    return () => clearTimeout(t);
  }, [cooldown]);
  async function send(e?: React.FormEvent) {
    e?.preventDefault();
    const addr = (sentTo || email).trim();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(addr)) {
      setErr("Enter a valid email address.");
      emailRef.current?.focus();
      return;
    }
    setBusy(true);
    setErr("");
    const problem = await sendMagicLink(addr);
    setBusy(false);
    if (problem) return setErr(problem);
    setSentTo(addr);
    setCooldown(30);
  }

  if (!cloudEnabled) {
    return (
      <div className="acct-wrap">
        <div className="acct-card">
          <Mark />
          <h1>Accounts are not switched on yet</h1>
          <p className="acct-sub">Your progress is saved in this browser for now.</p>
        </div>
      </div>
    );
  }

  if (!st.ready) {
    return (
      <div className="acct-wrap">
        <div className="acct-card acct-center" role="status" aria-live="polite">
          <span className="acct-spin" aria-hidden="true" />
          <p className="acct-sub">Loading your account...</p>
        </div>
      </div>
    );
  }

  /* ---------- signed in ---------- */
  if (st.user) return <YouView st={st} />;

  /* ---------- link sent ---------- */
  if (sentTo) {
    return (
      <div className="acct-wrap">
        <div className="acct-card acct-center">
          <span className="acct-mail" aria-hidden="true">
            <svg viewBox="0 0 24 24" width="30" height="30" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><rect x="3" y="5" width="18" height="14" rx="3" /><path d="M3.5 7l8.5 6 8.5-6" /></svg>
          </span>
          <h1>Check your email</h1>
          <p className="acct-sub">We sent a sign-in link to <b>{sentTo}</b>. Open it on this device to finish. It can take a minute, and it may land in spam.</p>
          {err && <p className="acct-err" role="alert">{err}</p>}
          <div className="acct-actions center">
            <button className="acct-btn primary" onClick={() => send()} disabled={busy || cooldown > 0}>
              {busy ? "Sending..." : cooldown > 0 ? `Resend in ${cooldown}s` : "Resend link"}
            </button>
            <button className="acct-btn" onClick={() => { setSentTo(""); setErr(""); }}>Use a different email</button>
          </div>
        </div>
      </div>
    );
  }

  /* ---------- signed out ---------- */
  const showEmail = providers ? providers.email : true;
  function social(p: "google" | "github") {
    if (providers && !providers[p]) {
      setErr(`${p === "google" ? "Google" : "GitHub"} sign-in is not switched on yet. Use email instead.`);
      return;
    }
    signInWith(p);
  }
  function validEmail() {
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      setErr("Enter a valid email address.");
      emailRef.current?.focus();
      return false;
    }
    return true;
  }
  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setInfo("");
    if (linkMode || mode === "signup") return send(e);
    if (!validEmail()) return;
    if (pw.length < 6) return setErr("Password must be at least 6 characters.");
    setBusy(true);
    setErr("");
    const problem = await passwordSignIn(email.trim(), pw);
    if (problem) { setBusy(false); setErr(problem); }
  }
  async function forgot() {
    if (!validEmail()) return;
    setBusy(true);
    setErr("");
    const problem = await sendPasswordReset(email.trim());
    setBusy(false);
    if (problem) setErr(problem);
    else setInfo("Password reset email sent. Check your inbox.");
  }
  const switchMode = (m: "login" | "signup") => { setMode(m); setErr(""); setInfo(""); setLinkMode(false); };
  const signup = mode === "signup";
  const byLink = signup || linkMode;
  return (
    <div className="auth">
      <div className="auth-form">
        <div>
          <h1>{signup ? "Sign up" : "Log in"}</h1>
          <p>{signup ? "Takes a few seconds." : "Pick up where you left off."}</p>
        </div>
        {st.message && <p className="acct-err" role="alert">{st.message}</p>}
        <div className="acct-social">
          <GoogleButton onError={setErr}>
            <button className="acct-oauth google" onClick={() => social("google")}><GoogleLogo /> Continue with Google</button>
          </GoogleButton>
          <button className="acct-oauth github" onClick={() => social("github")}><GithubLogo /> Continue with GitHub</button>
        </div>
        {err && !showEmail && <p className="acct-err" role="alert">{err}</p>}

        {showEmail && (
          <>
            <div className="acct-or"><span>or</span></div>
          <form onSubmit={submit} noValidate>
            <label htmlFor="acct-email" className="acct-field-label">Email address</label>
            <input
              id="acct-email"
              ref={emailRef}
              type="email"
              inputMode="email"
              autoComplete="email"
              value={email}
              onChange={(e) => { setEmail(e.target.value); setErr(""); }}
              placeholder="Enter your email address"
              aria-invalid={!!err}
            />
            {!byLink && (
              <>
                <div className="acct-pwrow">
                  <label htmlFor="acct-pw" className="acct-field-label">Password</label>
                  <button type="button" className="acct-forgot" onClick={forgot}>Forgot password?</button>
                </div>
                <div className="acct-pwbox">
                  <input
                    id="acct-pw"
                    type={showPw ? "text" : "password"}
                    autoComplete="current-password"
                    value={pw}
                    onChange={(e) => { setPw(e.target.value); setErr(""); }}
                    placeholder="Enter your password"
                  />
                  <button type="button" className="acct-eye" onClick={() => setShowPw((v) => !v)} aria-label={showPw ? "Hide password" : "Show password"}>
                    <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                      {showPw ? <><path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12z" /><circle cx="12" cy="12" r="3" /></> : <><path d="M3 3l18 18" /><path d="M10.6 5.1A9.7 9.7 0 0112 5c6.4 0 10 7 10 7a17 17 0 01-3.2 4M6.5 6.6C3.7 8.4 2 12 2 12s3.6 7 10 7c1.7 0 3.2-.4 4.5-1" /></>}
                    </svg>
                  </button>
                </div>
              </>
            )}
            {err && <p className="acct-err" role="alert">{err}</p>}
            {info && <p className="acct-ok" role="status">{info}</p>}
            <button className="acct-btn primary wide" disabled={busy}>
              {busy ? "Please wait..." : signup ? "Email me a sign-up link" : linkMode ? "Email me a sign-in link" : "Log in"}
            </button>
          </form>
            {!signup && (
              <button type="button" className="acct-forgot" onClick={() => { setLinkMode((v) => !v); setErr(""); setInfo(""); }}>
                {linkMode ? "Use a password instead" : "Email me a sign-in link instead"}
              </button>
            )}
          </>
        )}

        <p className="acct-switch">
          {signup ? "Have an account? " : "New here? "}
          <button type="button" onClick={() => switchMode(signup ? "login" : "signup")}>{signup ? "Log in" : "Create an account"}</button>
        </p>
        <p className="acct-fine center">By continuing you agree to the <Link href="/terms">terms</Link> and <Link href="/privacy">privacy page</Link>.</p>
      </div>
      {signup && <SignupPreview />}
    </div>
  );
}
