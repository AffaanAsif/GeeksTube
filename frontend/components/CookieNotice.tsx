"use client";
import { useEffect, useState } from "react";
import Link from "next/link";

const KEY = "gt-cookie-ok";

export default function CookieNotice() {
  const [show, setShow] = useState(false);
  useEffect(() => {
    try { if (!localStorage.getItem(KEY)) setShow(true); } catch { setShow(true); }
  }, []);
  if (!show) return null;
  const ok = () => {
    try { localStorage.setItem(KEY, "1"); } catch { /* ignore */ }
    setShow(false);
  };
  return (
    <div className="cookie-note" role="dialog" aria-label="Cookie notice">
      <p>
        Ads, analytics and embedded YouTube videos can set cookies. Your notes and history stay on your device.{" "}
        <Link href="/privacy">Privacy policy</Link>
      </p>
      <button type="button" onClick={ok}>Got it</button>
    </div>
  );
}
