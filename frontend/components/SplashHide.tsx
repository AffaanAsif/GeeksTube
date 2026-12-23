"use client";

import { useEffect } from "react";

// Hides the loading screen once the page is ready (never before 0.9 s, so the logo can finish drawing).
export default function SplashHide() {
  useEffect(() => {
    const el = document.getElementById("splash");
    if (!el) return;
    const started = (window as unknown as { __splashT?: number }).__splashT ?? performance.now();
    const wait = Math.max(0, 900 - (performance.now() - started));
    const t = setTimeout(() => {
      el.classList.add("hide");
      try { sessionStorage.setItem("gt-splash", "1"); } catch { /* private mode */ }
      setTimeout(() => el.remove(), 500);
    }, wait);
    return () => clearTimeout(t);
  }, []);
  return null;
}
