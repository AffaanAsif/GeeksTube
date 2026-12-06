import type { MetadataRoute } from "next";

const SITE = "https://www.geekstube.tech";
const PAGES: [string, number, MetadataRoute.Sitemap[number]["changeFrequency"]][] = [
  ["/", 1.0, "daily"], ["/courses", 0.9, "daily"], ["/browse", 0.8, "daily"], ["/categories", 0.8, "weekly"],
  ["/roadmaps", 0.8, "weekly"], ["/shorts", 0.6, "daily"], ["/problems", 0.6, "weekly"], ["/quiz", 0.5, "weekly"],
  ["/how-it-works", 0.5, "monthly"],
];

export default function sitemap(): MetadataRoute.Sitemap {
  const now = new Date();
  return PAGES.map(([path, priority, changeFrequency]) => ({ url: SITE + path, lastModified: now, changeFrequency, priority }));
}
