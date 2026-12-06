import Link from "next/link";

export default function NotFound() {
  return (
    <div style={{ padding: "64px 0", textAlign: "center" }}>
      <h1>Page not found</h1>
      <p>That page does not exist. Try the <Link href="/">home feed</Link>, <Link href="/courses">free courses</Link> or <Link href="/roadmaps">roadmaps</Link>.</p>
    </div>
  );
}
