import type { MetadataRoute } from "next";

export default function robots(): MetadataRoute.Robots {
  return {
    rules: [{ userAgent: "*", allow: "/", disallow: ["/history", "/liked", "/watch-later", "/progress", "/settings", "/playlists"] }],
    sitemap: "https://www.geekstube.tech/sitemap.xml",
    host: "https://www.geekstube.tech",
  };
}
