"use client";

import Link from "next/link";

export default function Error({ reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <div className="nf" style={{ maxWidth: 640, margin: "48px auto", padding: "0 16px" }}>
      <h1>Something went wrong</h1>
      <p>This page hit an error. It is usually temporary, for example while the server wakes up. Try again in a moment.</p>
      <p>
        <button type="button" onClick={() => reset()}>Try again</button>
      </p>
      <p>
        <Link href="/">Home</Link> · <Link href="/learn">Learn by topic</Link> · <Link href="/courses">Free courses</Link> · <Link href="/roadmaps">Roadmaps</Link>
      </p>
    </div>
  );
}
