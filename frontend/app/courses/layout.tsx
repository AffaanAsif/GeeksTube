import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Free programming courses",
  description: "Full free programming courses from trusted channels, grouped by provider and topic, with beginner-first ordering.",
  alternates: { canonical: "/courses" },
};

export default function Layout({ children }: { children: React.ReactNode }) {
  return children;
}
