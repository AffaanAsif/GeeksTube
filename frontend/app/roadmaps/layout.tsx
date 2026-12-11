import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Developer roadmaps with free videos",
  description: "Step-by-step learning roadmaps for web development, AI, security and systems. Each step has free videos, reading and a final project for you to build.",
  alternates: { canonical: "/roadmaps" },
};

export default function Layout({ children }: { children: React.ReactNode }) {
  return children;
}
