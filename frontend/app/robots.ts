import type { MetadataRoute } from "next";

export default function robots(): MetadataRoute.Robots {
  return {
    rules: [{ userAgent: "*", allow: "/", disallow: ["/history", "/liked", "/watch-later", "/progress", "/settings", "/playlists"] }],
    sitemap: "https://geekstube.tech/sitemap.xml",
    host: "https://geekstube.tech",
  };
}
