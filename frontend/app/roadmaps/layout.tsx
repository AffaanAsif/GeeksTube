import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Developer learning roadmaps",
  description: "Step-by-step roadmaps with free videos and hands-on projects for web, AI, security, systems and more.",
  alternates: { canonical: "/roadmaps" },
};

export default function Layout({ children }: { children: React.ReactNode }) {
  return children;
}
