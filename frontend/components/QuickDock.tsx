"use client";

import { usePhone } from "@/lib/usePhone";
import { useCallback, useEffect, useRef, useState } from "react";
import { usePathname } from "next/navigation";

// Quick tabs: drag any page link (for example from the left menu) onto the screen to pin it.
// A pinned page opens in a side panel next to the video, so nobody has to leave the lesson to check a roadmap or a lab.
type Pin = { href: string; label: string };
const KEY = "gt-pins";
const MAX = 8;

function load(): Pin[] {
  try {
    const v = JSON.parse(localStorage.getItem(KEY) || "[]");
    return Array.isArray(v) ? v.filter((p) => p && typeof p.href === "string" && typeof p.label === "string").slice(0, MAX) : [];
  } catch { return []; }
}

function embedSrc(href: string) {
  return href + (href.includes("?") ? "&" : "?") + "embed=1";
}

export default function QuickDock() {
  const pathname = usePathname();
  const [embedded, setEmbedded] = useState(false);
  const [pins, setPins] = useState<Pin[]>([]);
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);
  const [wide, setWide] = useState(false);
  const phone = usePhone();
  const [dragging, setDragging] = useState(false);
  const [over, setOver] = useState(false);
  const [loaded, setLoaded] = useState(false);
  const label = useRef("");

  useEffect(() => {
    if (window.self !== window.top) {
      document.documentElement.classList.add("embed");
      setEmbedded(true);
      return;
    }
    setPins(load());
  }, []);

  const save = useCallback((next: Pin[]) => {
    setPins(next);
    try { localStorage.setItem(KEY, JSON.stringify(next)); } catch { /* private mode */ }
  }, []);

  const add = useCallback((href: string, name: string) => {
    setPins((cur) => {
      const i = cur.findIndex((p) => p.href === href);
      const next = i >= 0 ? cur : [...cur, { href, label: name }].slice(-MAX);
      try { localStorage.setItem(KEY, JSON.stringify(next)); } catch { /* private mode */ }
      setActive(i >= 0 ? i : next.length - 1);
      return next;
    });
    setLoaded(false);
    setOpen(true);
  }, []);

  // Remember what the dragged link was called, and show the drop area while a link is being dragged.
  useEffect(() => {
    if (embedded) return;
    const start = (e: DragEvent) => {
      const a = (e.target as HTMLElement | null)?.closest?.("a[href]") as HTMLAnchorElement | null;
      if (!a) return;
      try {
        const u = new URL(a.href, location.href);
        if (u.origin !== location.origin) return;
      } catch { return; }
      label.current = (a.getAttribute("aria-label") || a.textContent || "").replace(/\s+/g, " ").trim().slice(0, 28);
      setDragging(true);
    };
    const end = () => { setDragging(false); setOver(false); };
    document.addEventListener("dragstart", start);
    document.addEventListener("dragend", end);
    document.addEventListener("drop", end);
    return () => {
      document.removeEventListener("dragstart", start);
      document.removeEventListener("dragend", end);
      document.removeEventListener("drop", end);
    };
  }, [embedded]);

  useEffect(() => {
    if (embedded) return;
    const toggle = () => { setOpen((o) => !o); setLoaded(false); };
    window.addEventListener("qd-toggle", toggle);
    return () => window.removeEventListener("qd-toggle", toggle);
  }, [embedded]);

  // Make room: the page shrinks while the panel is open.
  useEffect(() => {
    const el = document.documentElement;
    el.classList.toggle("qd-open", open && !embedded);
    el.classList.toggle("qd-wide", open && wide);
    return () => { el.classList.remove("qd-open", "qd-wide"); };
  }, [open, wide, embedded]);

  function onDrop(e: React.DragEvent) {
    e.preventDefault();
    setOver(false);
    setDragging(false);
    const raw = e.dataTransfer.getData("text/uri-list") || e.dataTransfer.getData("text/plain");
    try {
      const u = new URL(raw.split("\n")[0].trim(), location.href);
      if (u.origin !== location.origin) return;
      const href = u.pathname + u.search;
      add(href, label.current || u.pathname.replace(/^\//, "").split("/")[0] || "Home");
    } catch { /* not a link */ }
  }

  function remove(i: number) {
    const next = pins.filter((_, k) => k !== i);
    save(next);
    setActive((a) => Math.max(0, Math.min(a > i ? a - 1 : a, next.length - 1)));
    setLoaded(false);
    if (next.length === 0) setOpen(false);
  }

  if (embedded || phone) return null;
  const cur = pins[active];
  const here = pathname + (typeof window !== "undefined" ? window.location.search : "");
  const pageName = (typeof document !== "undefined" && document.title.split("|")[0].trim().slice(0, 28)) || "This page";

  return (
    <>
      {dragging && (
        <div
          className={`qd-drop${over ? " over" : ""}`}
          onDragOver={(e) => { e.preventDefault(); setOver(true); }}
          onDragLeave={() => setOver(false)}
          onDrop={onDrop}
        >
          <b>Drop to pin</b>
          <span>Opens next to what you are watching</span>
        </div>
      )}

      {open && (
        <aside className="qd-panel" aria-label="Quick tabs">
          <div className="qd-bar">
            <div className="qd-tabs" role="tablist">
              {pins.map((p, i) => (
                <span key={p.href} className={`qd-tab${i === active ? " on" : ""}`}>
                  <button role="tab" aria-selected={i === active} onClick={() => { setActive(i); setLoaded(false); }}>{p.label}</button>
                  <button className="x" aria-label={`Remove ${p.label}`} onClick={() => remove(i)}>×</button>
                </span>
              ))}
              {!pins.some((p) => p.href === here) && pins.length < MAX && (
                <button className="qd-add" onClick={() => add(here, pageName)}>+ Pin this page</button>
              )}
            </div>
            <div className="qd-tools">
              {cur && <a href={cur.href} target="_blank" rel="noreferrer" aria-label="Open in a new tab" title="Open in a new tab">↗</a>}
              <button onClick={() => setWide((w) => !w)} aria-label={wide ? "Make narrower" : "Make wider"} title={wide ? "Narrower" : "Wider"}>{wide ? "⇥" : "⇤"}</button>
              <button onClick={() => setOpen(false)} aria-label="Close quick tabs" title="Close">×</button>
            </div>
          </div>
          <div className={`qd-body${over ? " over" : ""}`}
            onDragOver={(e) => { e.preventDefault(); setOver(true); }}
            onDragLeave={() => setOver(false)}
            onDrop={onDrop}>
            {cur ? (
              <>
                {!loaded && <p className="qd-load">Loading…</p>}
                <iframe key={cur.href} src={embedSrc(cur.href)} title={cur.label} onLoad={() => setLoaded(true)} className={loaded ? "ready" : ""} />
              </>
            ) : (
              <div className="qd-empty">
                <b>Keep your roadmap or lab beside the video</b>
                <p>Drag any item from the left menu and drop it here. Or press “Pin this page”.</p>
              </div>
            )}
          </div>
        </aside>
      )}
    </>
  );
}
