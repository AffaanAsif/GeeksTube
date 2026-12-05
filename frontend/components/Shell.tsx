"use client";

import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useEffect, useState } from "react";
import { addQuery, getRecentQueries } from "@/lib/store";
import { SearchIcon } from "./Icons";

const MAIN = [
  { href: "/problems", label: "Solve a problem" },
  { href: "/courses", label: "Courses" },
  { href: "/shorts", label: "Shorts" },
  { href: "/roadmaps", label: "Roadmaps" },
  { href: "/progress", label: "Progress" },
];
const MORE = [
  { href: "/quiz", label: "Quiz" },
  { href: "/browse?dur=xlong", label: "Long videos" },
  { href: "/categories", label: "Categories" },
  { href: "/liked", label: "Liked" },
  { href: "/history", label: "History" },
  { href: "/watch-later", label: "Watch later" },
  { href: "/playlists", label: "Playlists" },
  { href: "/settings", label: "Settings" },
  { href: "/how-it-works", label: "How it works" },
];

export function LogoMark() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <polyline points="6,5 14,12 6,19" />
      <line x1="15" y1="19.5" x2="21" y2="19.5" />
    </svg>
  );
}

export default function Shell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const params = useSearchParams();
  const [q, setQ] = useState("");
  const [recent, setRecent] = useState<string[]>([]);

  useEffect(() => {
    setQ(pathname === "/results" ? params.get("q") ?? "" : "");
    setRecent(getRecentQueries());
  }, [pathname, params]);

  function isActive(href: string) {
    return pathname === href || pathname.startsWith(href + "/");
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
    <div className="shell">
      <header className="topbar">
        <Link href="/" className="logo" aria-label="GeeksTube home">
          <LogoMark />
          <span className="logo-text">geekstube</span>
        </Link>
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
        <nav className="topnav" aria-label="Main">
          {MAIN.map(({ href, label }) => (
            <Link key={href} href={href} className={isActive(href) ? "active" : ""}>{label}</Link>
          ))}
        </nav>
        <details className="more-menu">
          <summary>More</summary>
          <div className="panel">
            {MORE.map(({ href, label }) => <Link key={href} href={href}>{label}</Link>)}
          </div>
        </details>
      </header>
      <main className="main">{children}</main>
    </div>
  );
}
