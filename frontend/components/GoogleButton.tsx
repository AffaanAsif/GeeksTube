"use client";

import { useEffect, useRef, useState } from "react";
import { GOOGLE_CLIENT_ID, loadGoogle, onGoogleFail } from "@/lib/google";

// Google's own button: its screen names this website, not the Supabase address.
// `children` is the old redirect button, shown if Google's button cannot load.
export default function GoogleButton({ onError, children }: { onError: (m: string) => void; children: React.ReactNode }) {
  const box = useRef<HTMLDivElement>(null);
  const [shown, setShown] = useState(false);

  useEffect(() => {
    if (!GOOGLE_CLIENT_ID) return;
    let cancelled = false;
    onGoogleFail(() => onError("Google sign-in did not work. Please try again."));
    loadGoogle()
      .then((id) => {
        const el = box.current;
        if (cancelled || !el) return;
        const width = Math.min(400, el.parentElement?.clientWidth || 320);
        id.renderButton(el, { theme: "outline", size: "large", text: "continue_with", shape: "pill", width });
        setShown(true);
      })
      .catch(() => {});
    return () => { cancelled = true; onGoogleFail(() => {}); };
  }, [onError]);

  return (
    <>
      <div ref={box} style={{ display: shown ? "flex" : "none", justifyContent: "center", colorScheme: "light" }} />
      {!shown && children}
    </>
  );
}
