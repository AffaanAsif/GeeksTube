"use client";

import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { Suspense, useEffect, useState, useSyncExternalStore } from "react";
import { addQuery, getRecentQueries } from "@/lib/store";
import { SearchIcon } from "./Icons";
import SiteFooter from "./SiteFooter";
import QuickDock from "./QuickDock";
import RouteLoader from "./RouteLoader";
import { SERVER_STATE, cloudEnabled, getCloudState, initSync, subscribe } from "@/lib/cloud";

type Item = { href: string; label: string; icon: string };

// Small stroke icons (24x24 grid). Kept as path strings so the rail, drawer and bottom bar share them.
const ICONS: Record<string, string> = {
  home: "M3 11l9-8 9 8M5 10v10h5v-6h4v6h5V10",
  courses: "M4 5h7a3 3 0 013 3v12a2 2 0 00-2-2H4zM20 5h-6M20 5v13h-6",
  shorts: "M7 3h10a2 2 0 012 2v14a2 2 0 01-2 2H7a2 2 0 01-2-2V5a2 2 0 012-2zM10 9l5 3-5 3z",
  solve: "M14.5 6.5a4 4 0 00-5.3 5.3L3 18l3 3 6.2-6.2a4 4 0 005.3-5.3l-2.6 2.6-2.4-.6-.6-2.4z",
  lab: "M9 3h6M10 3v6l-5 9a2 2 0 002 3h10a2 2 0 002-3l-5-9V3M8 14h8",
  repos: "M8 6l-5 6 5 6M16 6l5 6-5 6M14 4l-4 16",
  roadmaps: "M9 4L3 6v14l6-2 6 2 6-2V4l-6 2zM9 4v14M15 6v14",
  longs: "M3 6h18v12H3zM10 9.5v5l4.5-2.5z",
  categories: "M4 4h6v6H4zM14 4h6v6h-6zM4 14h6v6H4zM14 14h6v6h-6z",
  liked: "M7 11v9H3v-9zM7 11l4-7a2 2 0 012 2v4h6a2 2 0 012 2l-1.5 6a2 2 0 01-2 1.5H7",
  history: "M3 12a9 9 0 109-9 9 9 0 00-7 3.5M3 4v4h4M12 8v5l3 2",
  later: "M12 3a9 9 0 100 18 9 9 0 000-18zM12 7v5l3 2",
  playlists: "M4 6h12M4 11h12M4 16h7M16 14v6l5-3z",
  settings: "M12 8.5a3.5 3.5 0 100 7 3.5 3.5 0 000-7zM19.4 13a7.7 7.7 0 000-2l2-1.6-2-3.4-2.4 1a7.5 7.5 0 00-1.7-1l-.4-2.6h-4l-.4 2.6a7.5 7.5 0 00-1.7 1l-2.4-1-2 3.4 2 1.6a7.7 7.7 0 000 2l-2 1.6 2 3.4 2.4-1c.5.4 1.1.7 1.7 1l.4 2.6h4l.4-2.6c.6-.3 1.2-.6 1.7-1l2.4 1 2-3.4z",
  quiz: "M9.5 9a2.5 2.5 0 115 0c0 1.7-2.5 2-2.5 4M12 17.5v.01M12 3a9 9 0 100 18 9 9 0 000-18z",
  progress: "M4 20V10M10 20V4M16 20v-7M22 20H2",
  help: "M12 3a9 9 0 100 18 9 9 0 000-18zM9.5 9.5a2.5 2.5 0 115 0c0 1.7-2.5 2-2.5 4M12 17.5v.01",
  menu: "M4 6h16M4 12h16M4 18h16",
  moon: "M20 14.5A8 8 0 019.5 4 8 8 0 1020 14.5z",
  sun: "M12 8a4 4 0 100 8 4 4 0 000-8zM12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4",
  close: "M6 6l12 12M18 6L6 18",
  panel: "M3 5h18v14H3zM14 5v14",
  more: "M5 12h.01M12 12h.01M19 12h.01",
};
function Ico({ name }: { name: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d={ICONS[name]} />
    </svg>
  );
}

const RAIL: Item[] = [
  { href: "/", label: "Home", icon: "home" },
  { href: "/courses", label: "Courses", icon: "courses" },
  { href: "/shorts", label: "Shorts", icon: "shorts" },
  { href: "/problems", label: "Solve", icon: "solve" },
  { href: "/lab", label: "Lab", icon: "lab" },
  { href: "/roadmaps", label: "Roadmaps", icon: "roadmaps" },
  { href: "/progress", label: "Progress", icon: "progress" },
  { href: "/repos", label: "Repos", icon: "repos" },
  { href: "/categories", label: "Categories", icon: "categories" },
  { href: "/liked", label: "Liked", icon: "liked" },
  { href: "/history", label: "History", icon: "history" },
  { href: "/watch-later", label: "Watch later", icon: "later" },
  { href: "/playlists", label: "Playlists", icon: "playlists" },
  { href: "/settings", label: "Settings", icon: "settings" },
];
const DRAWER_EXTRA: Item[] = [
  { href: "/browse?mode=longs", label: "Longs (1 hour+)", icon: "longs" },
  { href: "/browse?mode=gems", label: "Hidden gems", icon: "categories" },
  { href: "/terminal", label: "Practice terminal", icon: "solve" },
  { href: "/how-it-works", label: "How it works", icon: "help" },
];
const TABS: Item[] = [
  { href: "/", label: "Home", icon: "home" },
  { href: "/courses", label: "Courses", icon: "courses" },
  { href: "/shorts", label: "Shorts", icon: "shorts" },
  { href: "/categories", label: "Topics", icon: "categories" },
];

export function LogoMark() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <polyline points="6,5 14,12 6,19" />
      <line x1="15" y1="19.5" x2="21" y2="19.5" />
    </svg>
  );
}

// useSearchParams makes Next.js give up server rendering up to the nearest Suspense boundary. Keeping it in this
// tiny child means only this empty component waits for the browser, and every page's HTML reaches crawlers.
function QuerySync({ onQuery }: { onQuery: (q: string) => void }) {
  const pathname = usePathname();
  const params = useSearchParams();
  useEffect(() => {
    onQuery(pathname === "/results" ? params.get("q") ?? "" : "");
  }, [pathname, params, onQuery]);
  return null;
}

export default function Shell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const [q, setQ] = useState("");
  const [recent, setRecent] = useState<string[]>([]);
  const [drawer, setDrawer] = useState(false);
  const [theme, setTheme] = useState<"dark" | "light">("dark");
  const cloud = useSyncExternalStore(subscribe, getCloudState, () => SERVER_STATE);
  useEffect(() => { initSync(); }, []);

  useEffect(() => {
    setTheme(document.documentElement.dataset.theme === "light" ? "light" : "dark");
  }, []);
  useEffect(() => {
    setRecent(getRecentQueries());
    setDrawer(false);
  }, [pathname]);

  function toggleTheme() {
    const next = theme === "dark" ? "light" : "dark";
    setTheme(next);
    document.documentElement.dataset.theme = next;
    try { localStorage.setItem("gt-theme", next); } catch { /* private mode */ }
  }

  function isActive(href: string) {
    const path = href.split("?")[0];
    if (path === "/") return pathname === "/";
    return pathname === path || pathname.startsWith(path + "/");
  }

  // Press "/" anywhere to jump to the search box; Escape closes the menu
  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      const el = e.target as HTMLElement;
      if (e.key === "/" && !["INPUT", "TEXTAREA"].includes(el.tagName)) {
        e.preventDefault();
        document.getElementById("q")?.focus();
      }
      if (e.key === "Escape") setDrawer(false);
    }
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, []);

  function submit(e: React.FormEvent) {
    e.preventDefault();
    const text = q.trim();
    if (text.length < 2) return;
    addQuery(text);
    window.dispatchEvent(new CustomEvent("gt-go", { detail: "/results" }));
    router.push(`/results?q=${encodeURIComponent(text)}`);
  }

  if (pathname === "/terminal") return <>{children}</>;

  return (
    <div className="shell">
      <Suspense fallback={null}><QuerySync onQuery={setQ} /></Suspense>
      <header className="topbar">
        <div className="top-left">
          <button className="icon-btn" onClick={() => setDrawer((d) => !d)} aria-label="Menu" aria-expanded={drawer}>
            <Ico name="menu" />
          </button>
          <Link href="/" className="logo" aria-label="GeeksTube home">
            <LogoMark />
            <span className="logo-text">geekstube</span>
          </Link>
        </div>
        <form className="search" onSubmit={submit} role="search">
          <label htmlFor="q" className="sr-only">Search videos or describe a problem</label>
          <input
            id="q"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Search a topic or paste an error"
            list="recent-queries"
            autoComplete="off"
          />
          <datalist id="recent-queries">
            {recent.map((r) => <option key={r} value={r} />)}
          </datalist>
          <button type="submit" aria-label="Search"><SearchIcon /></button>
        </form>
        <div className="top-right">
          {cloudEnabled && (cloud.user
            ? <Link href="/account" className="signin-btn avatar" aria-label="Your account">{(cloud.user.email || "?").charAt(0)}</Link>
            : cloud.ready
              ? <Link href="/account" className="signin-btn">Sign in</Link>
              : <span className="signin-btn ph" aria-hidden="true">Sign in</span>)}
          <button className="icon-btn qd-btn" onClick={() => window.dispatchEvent(new Event("qd-toggle"))} aria-label="Quick tabs" title="Quick tabs: pin pages beside your video"><Ico name="panel" /></button>
          <Link href="/how-it-works" className="icon-btn hide-sm" aria-label="How it works"><Ico name="help" /></Link>
          <button className="icon-btn" onClick={toggleTheme} aria-label={theme === "dark" ? "Switch to light theme" : "Switch to dark theme"}>
            <Ico name={theme === "dark" ? "moon" : "sun"} />
          </button>
        </div>
      </header>

      <nav className="rail" aria-label="Main">
        {RAIL.map((it) => (
          <Link key={it.href} href={it.href} className={isActive(it.href) ? "active" : ""}>
            <Ico name={it.icon} />
            <span>{it.label}</span>
          </Link>
        ))}
      </nav>

      {drawer && <div className="scrim" onClick={() => setDrawer(false)} />}
      <aside className={`drawer${drawer ? " open" : ""}`} aria-hidden={!drawer}>
        <div className="drawer-head">
          <button className="icon-btn" onClick={() => setDrawer(false)} aria-label="Close menu"><Ico name="close" /></button>
          <Link href="/" className="logo"><LogoMark /><span className="logo-text">geekstube</span></Link>
        </div>
        <div className="drawer-list">
          {[...RAIL, ...DRAWER_EXTRA].map((it) => (
            <Link key={it.href} href={it.href} className={isActive(it.href) ? "active" : ""} tabIndex={drawer ? 0 : -1}>
              <Ico name={it.icon} />
              <span>{it.label}</span>
            </Link>
          ))}
        </div>
      </aside>

      <main className="main"><RouteLoader />{children}<SiteFooter /></main>
      <QuickDock />

      <nav className="tabbar" aria-label="Quick links">
        {TABS.map((it) => (
          <Link key={it.href} href={it.href} className={isActive(it.href) ? "active" : ""}>
            <Ico name={it.icon} />
            <span>{it.label}</span>
          </Link>
        ))}
        <button onClick={() => setDrawer(true)} aria-label="More">
          <Ico name="more" />
          <span>More</span>
        </button>
      </nav>
    </div>
  );
}
