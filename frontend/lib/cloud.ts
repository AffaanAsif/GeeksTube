"use client";

// Optional account sync. Progress stays in localStorage (so every page keeps working the same), and when a visitor
// signs in, a copy of those keys is kept in their own row in Supabase. No extra packages: plain fetch against
// Supabase Auth and its REST API. Without the two env vars below this file does nothing.

const RAW_URL = (process.env.NEXT_PUBLIC_SUPABASE_URL || "").trim();
const BASE = (() => {
  try { return RAW_URL ? new URL(RAW_URL).origin : ""; } catch { return RAW_URL.replace(/\/+$/, ""); }
})();
const ANON = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || "";
export const cloudEnabled = Boolean(BASE && ANON);

const SESSION_KEY = "gt_sb_session";
const DIRTY_KEY = "gt_sb_dirty";
const LAST_KEY = "gt_sb_last";
const RELOAD_KEY = "gt_sb_reload";
const synced = (k: string) => (k.startsWith("gf_") || k.startsWith("lt_") || k.startsWith("gt_")) && !k.startsWith("gt_sb_");

export type CloudUser = { id: string; email: string };
type Session = { access_token: string; refresh_token: string; expires_at: number; user: CloudUser };
export type CloudState = {
  user: CloudUser | null;
  status: "idle" | "syncing" | "synced" | "error";
  message: string;
  ready: boolean; // true once we know whether this browser has a saved session
  lastSynced: number; // ms timestamp of the last successful sync, 0 if none yet
};

export const SERVER_STATE: CloudState = { user: null, status: "idle", message: "", ready: false, lastSynced: 0 };
let state: CloudState = SERVER_STATE;
const listeners = new Set<() => void>();
function setState(p: Partial<CloudState>) {
  state = { ...state, ...p };
  listeners.forEach((f) => f());
}
export const getCloudState = () => state;
export function subscribe(f: () => void) {
  listeners.add(f);
  return () => {
    listeners.delete(f);
  };
}

let applying = false; // true while we write to localStorage ourselves, so it is not seen as a user change
let rev = 0;

function lget(k: string): string | null {
  try { return window.localStorage.getItem(k); } catch { return null; }
}
function lset(k: string, v: string) {
  try { window.localStorage.setItem(k, v); } catch { /* blocked */ }
}
function lremove(k: string) {
  try { window.localStorage.removeItem(k); } catch { /* blocked */ }
}

function readSession(): Session | null {
  try {
    const raw = lget(SESSION_KEY);
    return raw ? (JSON.parse(raw) as Session) : null;
  } catch { return null; }
}
const writeSession = (s: Session) => lset(SESSION_KEY, JSON.stringify(s));
function clearSession() {
  lremove(SESSION_KEY);
  lremove(DIRTY_KEY);
  lremove(LAST_KEY);
}

const hdr = (token?: string): Record<string, string> => ({ apikey: ANON, Authorization: `Bearer ${token || ANON}` });

async function accessToken(): Promise<string | null> {
  const s = readSession();
  if (!s) return null;
  if (s.expires_at - 60 > Date.now() / 1000) return s.access_token;
  try {
    const r = await fetch(`${BASE}/auth/v1/token?grant_type=refresh_token`, {
      method: "POST",
      headers: { apikey: ANON, "Content-Type": "application/json" },
      body: JSON.stringify({ refresh_token: s.refresh_token }),
    });
    if (!r.ok) {
      clearSession();
      setState({ user: null, status: "idle", message: "Your session expired. Please sign in again." });
      return null;
    }
    const j = await r.json();
    const ns: Session = {
      access_token: j.access_token,
      refresh_token: j.refresh_token,
      expires_at: j.expires_at ?? Math.floor(Date.now() / 1000) + (j.expires_in ?? 3600),
      user: { id: j.user.id, email: j.user.email ?? "" },
    };
    writeSession(ns);
    return ns.access_token;
  } catch {
    return s.access_token; // offline: try the old token
  }
}

// Supabase sends the visitor back to /account with the tokens in the URL hash.
async function captureRedirect(): Promise<string> {
  const h = window.location.hash;
  if (!h.includes("access_token") && !h.includes("error")) return "";
  const p = new URLSearchParams(h.replace(/^#/, ""));
  window.history.replaceState(null, "", window.location.pathname + window.location.search);
  const err = p.get("error_description");
  if (err) return err;
  const at = p.get("access_token");
  const rt = p.get("refresh_token");
  if (!at || !rt) return "";
  try {
    const r = await fetch(`${BASE}/auth/v1/user`, { headers: hdr(at) });
    if (!r.ok) return "Sign-in failed. Please try again.";
    const u = await r.json();
    writeSession({
      access_token: at,
      refresh_token: rt,
      expires_at: Math.floor(Date.now() / 1000) + Number(p.get("expires_in") || 3600),
      user: { id: u.id, email: u.email ?? "" },
    });
  } catch {
    return "Could not reach the sign-in service.";
  }
  return "";
}

function snapshot(): Record<string, string> {
  const out: Record<string, string> = {};
  try {
    const st = window.localStorage;
    for (let i = 0; i < st.length; i++) {
      const k = st.key(i);
      if (k && synced(k)) {
        const v = st.getItem(k);
        if (v !== null) out[k] = v;
      }
    }
  } catch { /* blocked */ }
  return out;
}

// Make localStorage equal to `target` (for the synced keys). Returns true if anything changed.
function replaceLocal(target: Record<string, string>): boolean {
  const cur = snapshot();
  let changed = false;
  applying = true;
  try {
    for (const k of Object.keys(cur)) if (!(k in target)) { lremove(k); changed = true; }
    for (const [k, v] of Object.entries(target)) if (cur[k] !== v) { lset(k, v); changed = true; }
  } finally {
    applying = false;
  }
  return changed;
}

type Json = unknown;
const isObj = (x: Json): x is Record<string, Json> => typeof x === "object" && x !== null && !Array.isArray(x);
function idOf(x: Json): string {
  if (isObj(x)) {
    const v = isObj(x.video) ? (x.video as Record<string, Json>).video_id : undefined;
    return String(x.id ?? x.video_id ?? v ?? x.day ?? x.date ?? JSON.stringify(x));
  }
  return String(x);
}
function mergeJson(cloud: Json, local: Json): Json {
  if (Array.isArray(cloud) && Array.isArray(local)) {
    const seen = new Set(cloud.map(idOf));
    const all = [...cloud, ...local.filter((x) => !seen.has(idOf(x)))];
    if (all.length && all.every((x) => isObj(x) && typeof x.at === "number")) {
      return all.sort((a, b) => ((b as Record<string, number>).at) - ((a as Record<string, number>).at));
    }
    return all;
  }
  if (isObj(cloud) && isObj(local)) {
    const out: Record<string, Json> = { ...local };
    for (const k of Object.keys(cloud)) out[k] = k in local ? mergeJson(cloud[k], local[k]) : cloud[k];
    return out;
  }
  return cloud ?? local;
}
function mergeStrings(cloud: string, local: string): string {
  try { return JSON.stringify(mergeJson(JSON.parse(cloud), JSON.parse(local))); } catch { return cloud; }
}

async function push(data?: Record<string, string>) {
  const tok = await accessToken();
  const s = readSession();
  if (!tok || !s) return;
  const startRev = rev;
  const body = { user_id: s.user.id, data: data ?? snapshot(), updated_at: new Date().toISOString() };
  const r = await fetch(`${BASE}/rest/v1/user_data?on_conflict=user_id`, {
    method: "POST",
    headers: { ...hdr(tok), "Content-Type": "application/json", Prefer: "resolution=merge-duplicates,return=representation" },
    body: JSON.stringify(body),
  });
  if (!r.ok) throw new Error("save");
  const rows = await r.json();
  lset(LAST_KEY, rows?.[0]?.updated_at ?? body.updated_at);
  if (rev === startRev) lset(DIRTY_KEY, "0");
}

// Pull the cloud copy and reconcile with this device. Returns true if localStorage changed.
async function pull(): Promise<boolean> {
  const tok = await accessToken();
  const s = readSession();
  if (!tok || !s) return false;
  const r = await fetch(`${BASE}/rest/v1/user_data?select=data,updated_at&user_id=eq.${s.user.id}`, { headers: hdr(tok) });
  if (!r.ok) throw new Error("load");
  const rows = (await r.json()) as { data: Record<string, string>; updated_at: string }[];
  const row = rows[0];
  const local = snapshot();
  if (!row) {
    if (Object.keys(local).length) await push(local);
    return false;
  }
  const cloud = row.data || {};
  const dirty = lget(DIRTY_KEY) === "1";
  const last = lget(LAST_KEY);
  if (!dirty && last) {
    // Nothing changed here since the last sync: mirror the cloud exactly (so deletions on other devices carry over).
    const changed = last === row.updated_at ? false : replaceLocal(cloud);
    lset(LAST_KEY, row.updated_at);
    return changed;
  }
  // First sign-in on this device, or unsynced changes here: merge both sides, then save the result.
  const merged: Record<string, string> = {};
  for (const k of new Set([...Object.keys(cloud), ...Object.keys(local)])) {
    merged[k] = k in cloud && k in local ? mergeStrings(cloud[k], local[k]) : (cloud[k] ?? local[k]);
  }
  const changed = replaceLocal(merged);
  await push(merged);
  return changed;
}

let timer: ReturnType<typeof setTimeout> | undefined;
function schedulePush() {
  clearTimeout(timer);
  timer = setTimeout(async () => {
    try {
      setState({ status: "syncing" });
      await push();
      setState({ status: "synced", message: "", lastSynced: Date.now() });
    } catch {
      setState({ status: "error", message: "Could not save. It will retry on your next change." });
    }
  }, 2500);
}

function onLocalChange(st: Storage, k: string) {
  if (applying || st !== window.localStorage || !synced(k) || !readSession()) return;
  rev++;
  lset(DIRTY_KEY, "1");
  schedulePush();
}

let started = false;
export async function initSync() {
  if (!cloudEnabled || started || typeof window === "undefined") return;
  started = true;
  const proto = Storage.prototype;
  const rawSet = proto.setItem;
  const rawRemove = proto.removeItem;
  proto.setItem = function (this: Storage, k: string, v: string) {
    rawSet.call(this, k, v);
    onLocalChange(this, k);
  };
  proto.removeItem = function (this: Storage, k: string) {
    rawRemove.call(this, k);
    onLocalChange(this, k);
  };

  const before = readSession();
  if (before) setState({ user: before.user });
  const msg = await captureRedirect();
  const s = readSession();
  setState({ user: s?.user ?? null, message: msg, ready: true });
  if (!s) return;
  try {
    setState({ status: "syncing" });
    const changed = await pull();
    setState({ status: "synced", lastSynced: Date.now() });
    const stamp = Number(window.sessionStorage.getItem(RELOAD_KEY) || 0);
    if (changed && Date.now() - stamp > 10000) {
      window.sessionStorage.setItem(RELOAD_KEY, String(Date.now()));
      window.location.reload(); // pages read localStorage when they load, so show the synced data
    }
  } catch {
    setState({ status: "error", message: "Could not sync right now. Your progress is still saved on this device." });
  }
}

export async function syncNow() {
  try {
    setState({ status: "syncing", message: "" });
    if (lget(DIRTY_KEY) === "1") await push();
    const changed = await pull();
    setState({ status: "synced", lastSynced: Date.now() });
    if (changed) window.location.reload();
  } catch {
    setState({ status: "error", message: "Could not sync right now." });
  }
}

export function signInWith(provider: "google" | "github") {
  window.location.href = `${BASE}/auth/v1/authorize?provider=${provider}&redirect_to=${encodeURIComponent(window.location.origin + "/account")}`;
}

export async function sendMagicLink(email: string): Promise<string> {
  try {
    const r = await fetch(`${BASE}/auth/v1/otp?redirect_to=${encodeURIComponent(window.location.origin + "/account")}`, {
      method: "POST",
      headers: { apikey: ANON, "Content-Type": "application/json" },
      body: JSON.stringify({ email, create_user: true }),
    });
    if (!r.ok) {
      const j = await r.json().catch(() => ({}));
      return j.msg || j.error_description || "Could not send the link. Try again in a minute.";
    }
    return "";
  } catch {
    return "Could not reach the sign-in service.";
  }
}

function saveAuthSession(j: { access_token: string; refresh_token: string; expires_at?: number; expires_in?: number; user: { id: string; email?: string } }) {
  writeSession({
    access_token: j.access_token,
    refresh_token: j.refresh_token,
    expires_at: j.expires_at ?? Math.floor(Date.now() / 1000) + (j.expires_in ?? 3600),
    user: { id: j.user.id, email: j.user.email ?? "" },
  });
}

async function authCall(path: string, body: object): Promise<{ ok: boolean; j: any }> {
  const r = await fetch(`${BASE}/auth/v1/${path}`, {
    method: "POST",
    headers: { apikey: ANON, "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  const j = await r.json().catch(() => ({}));
  return { ok: r.ok, j };
}

const niceError = (j: any, fallback: string) => {
  const m: string = j?.msg || j?.error_description || j?.message || "";
  if (/invalid login/i.test(m)) return "Wrong email or password.";
  if (/already registered/i.test(m)) return "That email already has an account. Log in instead.";
  if (/at least|password should/i.test(m)) return "Password must be at least 6 characters.";
  if (/not confirmed/i.test(m)) return "Confirm your email first. Check your inbox for the link.";
  if (/rate limit|too many/i.test(m)) return "Too many tries. Wait a minute and try again.";
  return m || fallback;
};

// Returns "" on success (the page then reloads), otherwise a message to show.
export async function passwordSignIn(email: string, password: string): Promise<string> {
  try {
    const { ok, j } = await authCall("token?grant_type=password", { email, password });
    if (!ok) return niceError(j, "Could not log in. Try again.");
    saveAuthSession(j);
    window.location.href = "/account";
    return "";
  } catch {
    return "Could not reach the sign-in service.";
  }
}

// Returns { error } or { confirm: true } when an email must be confirmed first.
export async function passwordSignUp(email: string, password: string): Promise<{ error?: string; confirm?: boolean }> {
  try {
    const { ok, j } = await authCall(`signup?redirect_to=${encodeURIComponent(window.location.origin + "/account")}`, { email, password });
    if (!ok) return { error: niceError(j, "Could not create the account. Try again.") };
    if (j.access_token) {
      saveAuthSession(j);
      window.location.href = "/account";
      return {};
    }
    // Supabase hides whether an email already exists: an empty identities list means it does.
    if (Array.isArray(j.identities) && j.identities.length === 0) return { error: "That email already has an account. Log in instead." };
    return { confirm: true };
  } catch {
    return { error: "Could not reach the sign-in service." };
  }
}

export async function sendPasswordReset(email: string): Promise<string> {
  try {
    const { ok, j } = await authCall(`recover?redirect_to=${encodeURIComponent(window.location.origin + "/account")}`, { email });
    return ok ? "" : niceError(j, "Could not send the reset email.");
  } catch {
    return "Could not reach the sign-in service.";
  }
}

export async function signOut() {
  try {
    if (lget(DIRTY_KEY) === "1") await push();
  } catch { /* offline: nothing more we can do */ }
  const tok = readSession()?.access_token;
  if (tok) fetch(`${BASE}/auth/v1/logout`, { method: "POST", headers: hdr(tok) }).catch(() => {});
  clearSession();
  replaceLocal({}); // the copy is safe in the cloud; do not leave it on a shared device
  setState({ user: null, status: "idle", message: "" });
  window.location.href = "/account";
}

// Google One Tap: Google hands us an ID token and Supabase swaps it for a normal session (new emails get an account).
// Returns true on success.
export async function oneTapSignIn(idToken: string, nonce: string): Promise<boolean> {
  try {
    const { ok, j } = await authCall("token?grant_type=id_token", { provider: "google", id_token: idToken, nonce });
    if (!ok || !j.access_token) return false;
    saveAuthSession(j);
    window.location.reload(); // initSync then merges this device's progress with the account
    return true;
  } catch {
    return false;
  }
}

export type Providers = { google: boolean; github: boolean; email: boolean };
let providersCache: Promise<Providers> | null = null;
// Ask Supabase which sign-in methods are switched on, so we only show buttons that will work.
export function getProviders(): Promise<Providers> {
  if (!providersCache) {
    providersCache = fetch(`${BASE}/auth/v1/settings`, { headers: { apikey: ANON } })
      .then((r) => (r.ok ? r.json() : Promise.reject(new Error("settings"))))
      .then((j) => ({ google: !!j.external?.google, github: !!j.external?.github, email: j.external?.email !== false }))
      .catch(() => ({ google: false, github: false, email: true }));
  }
  return providersCache;
}
