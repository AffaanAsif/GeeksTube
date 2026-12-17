"use client";

import { useEffect, useSyncExternalStore } from "react";
import { usePathname } from "next/navigation";
import { SERVER_STATE, cloudEnabled, getCloudState, oneTapSignIn, subscribe } from "@/lib/cloud";

// The "one tap" Google popup for signed-out visitors. Without NEXT_PUBLIC_GOOGLE_CLIENT_ID it does nothing.
const CLIENT_ID = process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID || "";
const SCRIPT = "https://accounts.google.com/gsi/client";

// Google gets the hash of a random value, Supabase gets the value itself and checks that they match.
async function makeNonce() {
  const raw = Array.from(crypto.getRandomValues(new Uint8Array(32)), (b) => b.toString(16).padStart(2, "0")).join("");
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(raw));
  const hashed = Array.from(new Uint8Array(digest), (b) => b.toString(16).padStart(2, "0")).join("");
  return { raw, hashed };
}

export default function GoogleOneTap() {
  const st = useSyncExternalStore(subscribe, getCloudState, () => SERVER_STATE);
  const path = usePathname();
  // Not on watch or practice pages, so it never covers the video or the terminal.
  const show = cloudEnabled && Boolean(CLIENT_ID) && st.ready && !st.user && !/^\/(watch|practice|terminal|shorts)/.test(path);

  useEffect(() => {
    if (!show) return;
    let cancelled = false;

    async function start() {
      const { raw, hashed } = await makeNonce();
      const id = (window as any).google?.accounts?.id;
      if (cancelled || !id) return;
      id.initialize({
        client_id: CLIENT_ID,
        nonce: hashed,
        use_fedcm_for_prompt: true,
        cancel_on_tap_outside: false,
        callback: (res: { credential: string }) => { oneTapSignIn(res.credential, raw); },
      });
      id.prompt();
    }

    let script = document.querySelector<HTMLScriptElement>(`script[src="${SCRIPT}"]`);
    if (!script) {
      script = document.createElement("script");
      script.src = SCRIPT;
      script.async = true;
      document.head.appendChild(script);
    }
    if ((window as any).google?.accounts?.id) start();
    else script.addEventListener("load", start);

    return () => {
      cancelled = true;
      script?.removeEventListener("load", start);
      (window as any).google?.accounts?.id?.cancel();
    };
  }, [show]);

  return null;
}
