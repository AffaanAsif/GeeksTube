"use client";

import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import PageLoader, { type LoaderKind } from "./PageLoader";

const MAP: [string, LoaderKind][] = [
  ["/roadmaps", "roadmaps"], ["/courses", "courses"], ["/course", "courses"], ["/shorts", "shorts"],
  ["/problems", "solve"], ["/practice", "solve"], ["/quiz", "solve"], ["/lab", "lab"], ["/progress", "progress"],
  ["/repos", "repos"], ["/categories", "categories"], ["/browse", "categories"], ["/liked", "liked"],
  ["/history", "history"], ["/playlists", "playlists"], ["/watch", "watch"], ["/video", "watch"],
  ["/settings", "settings"], ["/account", "settings"], ["/terminal", "terminal"],
];
const kindOf = (path: string) => MAP.find(([p]) => path === p || path.startsWith(p + "/"))?.[1] ?? "default";

/*
  Shows the loading animation of the page being opened while someone moves around the site.
  This used to be app/loading.tsx, but that also put the animation, not the text, first in every page's HTML,
  so crawlers that don't run JavaScript saw no content in the main area.
*/
export default function RouteLoader() {
  const path = usePathname() || "/";
  const [to, setTo] = useState<string | null>(null);
  useEffect(() => { setTo(null); }, [path]);
  useEffect(() => {
    let wait: ReturnType<typeof setTimeout>, stop: ReturnType<typeof setTimeout>;
    const start = (next: string) => {
      clearTimeout(wait); clearTimeout(stop);
      if (next === location.pathname) return;
      const from = location.pathname;
      wait = setTimeout(() => { if (location.pathname === from) setTo(next); }, 140); // quick pages never flash it
      stop = setTimeout(() => setTo(null), 12000);
    };
    const onClick = (e: MouseEvent) => {
      if (e.button || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      const a = (e.target as Element | null)?.closest?.("a[href]") as HTMLAnchorElement | null;
      if (!a || (a.target && a.target !== "_self") || a.hasAttribute("download") || a.origin !== location.origin) return;
      start(a.pathname);
    };
    const onGo = (e: Event) => start((e as CustomEvent<string>).detail);
    document.addEventListener("click", onClick, true);
    window.addEventListener("gt-go", onGo);
    return () => { clearTimeout(wait); clearTimeout(stop); document.removeEventListener("click", onClick, true); window.removeEventListener("gt-go", onGo); };
  }, []);
  return to ? <div className="route-load"><PageLoader kind={kindOf(to)} /></div> : null;
}
