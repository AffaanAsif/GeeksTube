import Link from "next/link";

export const metadata = { title: "Page not found", robots: { index: false } };

export default function NotFound() {
  return (
    <div className="nf">
      <h1>We could not find that page</h1>
      <p className="sub">
        The link may be old, or the video may have been removed by its creator. Try a search instead.
      </p>
      <form action="/results" method="get" role="search">
        <input name="q" type="search" placeholder="Search for a topic or a problem" aria-label="Search" />
        <button type="submit">Search</button>
      </form>
      <nav aria-label="Where to go">
        <Link href="/">Home</Link>
        <Link href="/courses">Free courses</Link>
        <Link href="/roadmaps">Roadmaps</Link>
        <Link href="/categories">Topics</Link>
      </nav>
      <p className="sub small" style={{ marginTop: 18 }}>Something broken? <Link href="/sources">Report it here</Link>.</p>
    </div>
  );
}
