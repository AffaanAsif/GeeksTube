import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Browse programming topics",
  description: "Explore videos by topic: AI, Python, web development, security, Linux, hardware, games and more.",
  alternates: { canonical: "/categories" },
};

export default function Layout({ children }: { children: React.ReactNode }) {
  return children;
}
