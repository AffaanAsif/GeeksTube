/** @type {import('next').NextConfig} */
// The practice-terminal workers run code that strangers type. These headers cut their network off:
// the JavaScript runner may not connect anywhere; the Python runner may only download its own runtime.
const nextConfig = {
  reactStrictMode: true,
  async headers() {
    return [
      { source: "/term/js.js", headers: [{ key: "Content-Security-Policy", value: "default-src 'none'; script-src 'self' 'unsafe-eval'; connect-src 'none'" }] },
      { source: "/term/py.js", headers: [{ key: "Content-Security-Policy", value: "default-src 'none'; script-src 'self' https://cdn.jsdelivr.net 'unsafe-eval' 'wasm-unsafe-eval'; connect-src https://cdn.jsdelivr.net" }] },
    ];
  },
};

export default nextConfig;
