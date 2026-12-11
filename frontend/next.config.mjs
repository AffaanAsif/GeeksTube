/** @type {import('next').NextConfig} */
// The practice-terminal workers run code that strangers type. These headers cut their network off:
// the JavaScript runner may not connect anywhere; the Python runner may only download its own runtime.
const nextConfig = {
  reactStrictMode: true,
  async headers() {
    return [
      { source: "/:path*", headers: [
        { key: "X-Content-Type-Options", value: "nosniff" },
        { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
        { key: "X-Frame-Options", value: "SAMEORIGIN" },
        { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=(), payment=()" },
        { key: "Strict-Transport-Security", value: "max-age=63072000; includeSubDomains" },
      ] },
      // Personal and tool pages are for people, not search results. A header works for pages that are client components.
      { source: "/:page(watch|course|practice|results|history|liked|watch-later|progress|settings|playlists)", headers: [{ key: "X-Robots-Tag", value: "noindex, follow" }] },
      { source: "/roadmaps/new", headers: [{ key: "X-Robots-Tag", value: "noindex, follow" }] },
      { source: "/term/js.js", headers: [{ key: "Content-Security-Policy", value: "default-src 'none'; script-src 'self' 'unsafe-eval'; connect-src 'none'" }] },
      { source: "/term/py.js", headers: [{ key: "Content-Security-Policy", value: "default-src 'none'; script-src 'self' https://cdn.jsdelivr.net 'unsafe-eval' 'wasm-unsafe-eval'; connect-src https://cdn.jsdelivr.net" }] },
    ];
  },
};

export default nextConfig;
