"use client";

export default function GlobalError({ reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <html lang="en">
      <body style={{ fontFamily: "system-ui, sans-serif", background: "#0f0f0f", color: "#f1f1f1", margin: 0 }}>
        <div style={{ maxWidth: 640, margin: "64px auto", padding: "0 16px" }}>
          <h1>Something went wrong</h1>
          <p>GeeksTube hit an unexpected error. Please try again.</p>
          <p>
            <button type="button" onClick={() => reset()} style={{ padding: "10px 16px", borderRadius: 999, border: 0, background: "#a78bfa", color: "#0f0f0f", cursor: "pointer" }}>Try again</button>
          </p>
          <p><a href="/" style={{ color: "#a78bfa" }}>Go to the home page</a></p>
        </div>
      </body>
    </html>
  );
}
