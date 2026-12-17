"use client";

import { useEffect, useSyncExternalStore } from "react";
import { usePathname } from "next/navigation";
import { SERVER_STATE, cloudEnabled, getCloudState, subscribe } from "@/lib/cloud";
import { GOOGLE_CLIENT_ID, loadGoogle } from "@/lib/google";

// The "one tap" Google popup for signed-out visitors. Without NEXT_PUBLIC_GOOGLE_CLIENT_ID it does nothing.

export default function GoogleOneTap() {
  const st = useSyncExternalStore(subscribe, getCloudState, () => SERVER_STATE);
  const path = usePathname();
  // Not on watch or practice pages, so it never covers the video or the terminal.
  const show = cloudEnabled && Boolean(GOOGLE_CLIENT_ID) && st.ready && !st.user && !/^\/(watch|practice|terminal|shorts)/.test(path);

  useEffect(() => {
    if (!show) return;
    let cancelled = false;
    let google: any;
    loadGoogle()
      .then((id) => {
        if (cancelled) return;
        google = id;
        id.prompt();
      })
      .catch(() => {});
    return () => {
      cancelled = true;
      google?.cancel();
    };
  }, [show]);

  return null;
}
