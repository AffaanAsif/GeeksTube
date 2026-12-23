"use client";

import { usePathname } from "next/navigation";
import PageLoader, { type LoaderKind } from "@/components/PageLoader";

const MAP: [string, LoaderKind][] = [
  ["/roadmaps", "roadmaps"], ["/courses", "courses"], ["/course", "courses"], ["/shorts", "shorts"],
  ["/problems", "solve"], ["/practice", "solve"], ["/quiz", "solve"], ["/lab", "lab"], ["/progress", "progress"],
  ["/repos", "repos"], ["/categories", "categories"], ["/browse", "categories"], ["/liked", "liked"],
  ["/history", "history"], ["/playlists", "playlists"], ["/watch", "watch"], ["/video", "watch"],
  ["/settings", "settings"], ["/account", "settings"], ["/terminal", "terminal"],
];

// Shows a different small animation depending on the page being opened.
export default function Loading() {
  const path = usePathname() || "/";
  const kind = MAP.find(([p]) => path === p || path.startsWith(p + "/"))?.[1] ?? "default";
  return <PageLoader kind={kind} />;
}
