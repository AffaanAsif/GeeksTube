import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Browse all videos",
  description: "Browse and filter the full GeeksTube library of programming videos by topic, length and level.",
  alternates: { canonical: "/browse" },
};

export default function Layout({ children }: { children: React.ReactNode }) {
  return children;
}
