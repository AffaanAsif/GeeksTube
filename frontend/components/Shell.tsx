"use client";

import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useEffect, useState } from "react";
import { addQuery, getRecentQueries } from "@/lib/store";
import {
  BoltIcon, CapIcon, ClockIcon, FlameBigIcon, GearIcon, GridIcon, HeartIcon, HistoryIcon, HomeIcon, HourglassIcon, InfoIcon, ListIcon,
  MenuIcon, QuizIcon, RouteIcon, SearchIcon, TargetIcon, WrenchIcon,
} from "./Icons";

const NAV = [
  { href: "/", label: "Home", Icon: HomeIcon, opt: false },
  { href: "/problems", label: "Solve a problem", Icon: WrenchIcon, opt: false },
  { href: "/shorts", label: "Shorts", Icon: BoltIcon, opt: false },
  { href: "/courses", label: "Courses", Icon: CapIcon, opt: false },
  { href: "/roadmaps", label: "Roadmaps", Icon: RouteIcon, opt: false },
  { href: "/progress", label: "My progress", Icon: FlameBigIcon, opt: false },
  { href: "/quiz", label: "Quiz", Icon: QuizIcon, opt: false },
  { href: "/browse?dur=xlong", label: "Longs", Icon: HourglassIcon, opt: false },
  { href: "/liked", label: "Liked", Icon: HeartIcon, opt: true },
  { href: "/history", label: "History", Icon: HistoryIcon, opt: true },
  { href: "/watch-later", label: "Watch later", Icon: ClockIcon, opt: false },
  { href: "/categories", label: "Categories", Icon: GridIcon, opt: false },
  { href: "/playlists", label: "Playlists", Icon: ListIcon, opt: true },
  { href: "/settings", label: "Settings", Icon: GearIcon, opt: true },
  { href: "/how-it-works", label: "How it works", Icon: InfoIcon, opt: true },
];

export default function Shell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const params = useSearchParams();
  const [q, setQ] = useState("");
  const [recent, setRecent] = useState<string[]>([]);
  const [mini, setMini] = useState(false);

  useEffect(() => {
    try { setMini(localStorage.getItem("pp_mini") === "1"); } catch { /* storage unavailable */ }
  }, []);

  function toggleMenu() {
    setMini((m) => {
      try { localStorage.setItem("pp_mini", m ? "0" : "1"); } catch { /* storage unavailable */ }
      return !m;
    });
  }

  useEffect(() => {
    setQ(pathname === "/results" ? params.get("q") ?? "" : "");
    setRecent(getRecentQueries());
  }, [pathname, params]);

  function isActive(href: string) {
    const [path, query] = href.split("?");
    if (path === "/roadmaps") return pathname.startsWith("/roadmaps");
    if (pathname !== path) return false;
    return query ? params.toString() === query : path !== "/browse" || !params.get("dur");
  }

  // Press "/" anywhere to jump to the search box
  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      const el = e.target as HTMLElement;
      if (e.key === "/" && !["INPUT", "TEXTAREA"].includes(el.tagName)) {
        e.preventDefault();
        document.getElementById("q")?.focus();
      }
    }
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, []);

  function submit(e: React.FormEvent) {
    e.preventDefault();
    const text = q.trim();
    if (text.length < 2) return;
    addQuery(text);
    router.push(`/results?q=${encodeURIComponent(text)}`);
  }

  return (
    <div className={mini ? "shell mini" : "shell"}>
      <header className="topbar">
        <div className="top-left">
          <button className="icon-btn" aria-label="Toggle menu" aria-expanded={!mini} type="button" onClick={toggleMenu}>
            <MenuIcon />
          </button>
          <Link href="/" className="logo" aria-label="GeeksTube home">
            <span className="logo-mark" aria-hidden="true"><TargetIcon /></span>
            <span className="logo-text">GeeksTube</span>
          </Link>
        </div>
        <form className="search" onSubmit={submit} role="search">
          <label htmlFor="q" className="sr-only">Search videos or describe a problem</label>
          <input
            id="q"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Search videos or describe a problem"
            list="recent-queries"
            autoComplete="off"
          />
          <datalist id="recent-queries">
            {recent.map((r) => <option key={r} value={r} />)}
          </datalist>
          <button type="submit" aria-label="Search"><SearchIcon /></button>
        </form>
        <div className="top-right">
          <span className="avatar" style={{ background: "#8e44ad" }} aria-hidden="true">L</span>
        </div>
      </header>

      <nav className="sidebar" aria-label="Main">
        {NAV.map(({ href, label, Icon, opt }) => (
          <Link
            key={href}
            href={href}
            className={`side-item${opt ? " opt" : ""}${isActive(href) ? " active" : ""}`}
          >
            <Icon />
            <span>{label}</span>
          </Link>
        ))}
        <div className="side-sep" />
        <p className="side-note">
          Videos play in YouTube&apos;s own player. Picks come from public threads on Hacker News,
          Stack Exchange and Reddit.
        </p>
      </nav>

      <main className="main">{children}</main>
    </div>
  );
}
