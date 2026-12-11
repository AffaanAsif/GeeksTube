"use client";

import { useEffect, useState } from "react";
import { CONTACT_EMAIL, REPO_ISSUES } from "@/lib/site";

const KINDS = [
  { id: "bug", label: "Something is broken", tag: "Bug" },
  { id: "video", label: "A video is wrong or off-topic", tag: "Video" },
  { id: "idea", label: "I have an idea", tag: "Idea" },
  { id: "confusing", label: "Something is confusing", tag: "Confusing" },
  { id: "love", label: "I like it", tag: "Praise" },
];

export default function FeedbackButton() {
  const [open, setOpen] = useState(false);
  const [kind, setKind] = useState("");
  const [text, setText] = useState("");

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [open]);

  const tag = KINDS.find((k) => k.id === kind)?.tag ?? "Feedback";
  const title = `[${tag}] GeeksTube feedback`;
  function body() {
    const page = typeof window !== "undefined" ? window.location.href : "";
    return `${text.trim() || "(no message)"}\n\n---\nPage: ${page}\nScreen: ${typeof window !== "undefined" ? `${window.innerWidth}x${window.innerHeight}` : ""}`;
  }
  const mail = `mailto:${CONTACT_EMAIL}?subject=${encodeURIComponent(title)}&body=${encodeURIComponent(body())}`;
  const gh = `${REPO_ISSUES}?title=${encodeURIComponent(title)}&body=${encodeURIComponent(body())}`;

  return (
    <>
      <button className="fb-btn" onClick={() => setOpen((o) => !o)} aria-expanded={open} aria-haspopup="dialog">
        <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="M21 12a8 8 0 01-11.6 7.1L4 20l1-4.6A8 8 0 1121 12z" />
        </svg>
        Feedback
      </button>
      {open && (
        <div className="fb-panel" role="dialog" aria-label="Send feedback">
          <div className="fb-head">
            <b>What is this about?</b>
            <button className="fb-x" onClick={() => setOpen(false)} aria-label="Close">×</button>
          </div>
          <div className="fb-chips">
            {KINDS.map((k) => (
              <button key={k.id} className={`fb-chip${kind === k.id ? " on" : ""}`} onClick={() => setKind(k.id)}>{k.label}</button>
            ))}
          </div>
          <textarea
            className="fb-text"
            value={text}
            onChange={(e) => setText(e.target.value)}
            placeholder="Add details if you like (optional)"
            rows={3}
            maxLength={1500}
          />
          <div className="fb-send">
            <a className="fb-go" href={mail} onClick={() => setOpen(false)}>Send by email</a>
            <a className="fb-go ghost" href={gh} target="_blank" rel="noopener noreferrer" onClick={() => setOpen(false)}>Post on GitHub</a>
          </div>
          <p className="fb-note">The page you are on is added automatically. No account needed for email.</p>
        </div>
      )}
    </>
  );
}
